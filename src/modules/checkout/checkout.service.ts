import { randomBytes } from "node:crypto";
import { ObjectId, type Document } from "mongodb";
import type Stripe from "stripe";
import { collections } from "../../config/db";
import { env } from "../../config/env";
import { getStripe } from "../../config/stripe";
import type { AuthUser, OrderItemDoc } from "../../types";
import { ApiError } from "../../utils/ApiError";
import { allocateProportionally, fromCents, toCents } from "../../utils/money";
import { evaluateCoupon, redeemCoupon, type CouponCheck } from "../coupons/coupons.service";
import { buildCart } from "./cart.service";

const MIN_CHARGE_CENTS = 50;

interface SessionInput {
  productIds: string[];
  couponCode?: string;
}

export async function createCheckoutSession(user: AuthUser, input: SessionInput) {
  const stripe = getStripe();
  const cart = await buildCart(user, input.productIds);

  let coupon: CouponCheck | null = null;
  if (input.couponCode) {
    coupon = await evaluateCoupon(input.couponCode, user.id, cart.totalCents);
  }

  const couponCents = coupon?.discountCents ?? 0;
  const payableCents = cart.totalCents - couponCents;
  if (payableCents < MIN_CHARGE_CENTS) {
    throw new ApiError(400, "The payable amount must be at least $0.50 to pay online");
  }

  const shares = allocateProportionally(couponCents, cart.lines.map((l) => l.priceCents));

  const items: OrderItemDoc[] = cart.lines.map((l, i) => ({
    productId: l.productId,
    sellerId: l.sellerId,
    sellerName: l.sellerName,
    name: l.name,
    thumbnail: l.thumbnail,
    listPrice: fromCents(l.listCents),
    price: fromCents(l.priceCents),
    paidAmount: fromCents(l.priceCents - shares[i]),
  }));

  const now = new Date();
  const orderId = `PX-${randomBytes(4).toString("hex").toUpperCase()}`;

  const { insertedId } = await collections.orders().insertOne({
    orderId,
    buyerId: new ObjectId(user.id),
    buyerName: user.name,
    buyerEmail: user.email,
    items,
    subtotal: fromCents(cart.subtotalCents),
    productDiscount: fromCents(cart.productDiscountCents),
    couponCode: coupon?.code ?? null,
    couponId: coupon?.couponId ?? null,
    couponDiscount: fromCents(couponCents),
    discount: fromCents(cart.subtotalCents - payableCents),
    totalAmount: fromCents(payableCents),
    currency: "usd",
    paymentStatus: "pending",
    orderStatus: "processing",
    paymentGateway: "stripe",
    createdAt: now,
    updatedAt: now,
  });

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = items.map((item, i) => ({
    quantity: 1,
    price_data: {
      currency: "usd",
      unit_amount: cart.lines[i].priceCents - shares[i],
      product_data: {
        name: item.name,
        ...(item.thumbnail.startsWith("https://") ? { images: [item.thumbnail] } : {}),
      },
    },
  }));

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: user.email,
      line_items: lineItems,
      metadata: { orderId },
      client_reference_id: String(insertedId),
      success_url: `${env.CLIENT_URL_PRIMARY}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.CLIENT_URL_PRIMARY}/payment/cancelled`,
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");

    await collections.orders().updateOne({ _id: insertedId }, { $set: { stripeSessionId: session.id } });
    return { url: session.url };
  } catch (error) {
    await collections.orders().deleteOne({ _id: insertedId });
    console.error("Stripe session creation failed:", error instanceof Error ? error.message : error);
    throw new ApiError(502, "Could not start the payment. Please try again.");
  }
}

function summarize(order: Document) {
  return {
    _id: order._id,
    orderId: order.orderId,
    totalAmount: order.totalAmount,
    transactionId: order.transactionId,
    items: (order.items as OrderItemDoc[]).map((i) => ({ productId: i.productId, name: i.name })),
  };
}

async function markFailed(order: Document, session: Stripe.Checkout.Session) {
  const now = new Date();
  await collections
    .orders()
    .updateOne(
      { _id: order._id, paymentStatus: "pending" },
      { $set: { paymentStatus: "failed", orderStatus: "cancelled", updatedAt: now } },
    );
  await collections.payments().updateOne(
    { orderId: order.orderId },
    {
      $setOnInsert: {
        transactionId: session.id,
        orderId: order.orderId,
        buyerId: order.buyerId,
        buyerName: order.buyerName,
        buyerEmail: order.buyerEmail,
        gateway: "stripe",
        amount: order.totalAmount,
        currency: "usd",
        status: "failed",
        gatewayStatus: session.payment_status,
        createdAt: now,
      },
    },
    { upsert: true },
  );
}

export async function verifyPayment(user: AuthUser, sessionId: string) {
  const stripe = getStripe();

  const order = await collections
    .orders()
    .findOne({ stripeSessionId: sessionId, buyerId: new ObjectId(user.id) });
  if (!order) throw new ApiError(404, "Order not found for this payment");
  if (order.paymentStatus === "paid") return { order: summarize(order) };

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
  } catch (error) {
    console.error("Stripe session lookup failed:", error instanceof Error ? error.message : error);
    throw new ApiError(502, "Could not verify the payment right now. Please try again.");
  }

  if (session.metadata?.orderId !== order.orderId) {
    throw new ApiError(400, "This payment does not match the order");
  }

  if (session.payment_status !== "paid") {
    if (session.status === "expired") await markFailed(order, session);
    throw new ApiError(402, "Payment has not been completed");
  }

  if (session.amount_total !== toCents(order.totalAmount)) {
    await markFailed(order, session);
    throw new ApiError(400, "The paid amount does not match the order total");
  }

  const intent =
    session.payment_intent && typeof session.payment_intent === "object" ? session.payment_intent : null;
  const transactionId =
    intent?.id ?? (typeof session.payment_intent === "string" ? session.payment_intent : session.id);
  const now = new Date();

  // Only one request can move the order from "pending" to "paid", so the
  // side effects below run exactly once even if verify is called twice.
  const claimed = await collections.orders().findOneAndUpdate(
    { _id: order._id, paymentStatus: "pending" },
    {
      $set: {
        paymentStatus: "paid",
        orderStatus: "completed",
        transactionId,
        validatedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!claimed) {
    const current = await collections.orders().findOne({ _id: order._id });
    if (current?.paymentStatus === "paid") return { order: summarize(current) };
    throw new ApiError(409, "This order can no longer be paid");
  }

  try {
    await collections.payments().updateOne(
      { orderId: order.orderId },
      {
        $set: {
          transactionId,
          orderId: order.orderId,
          buyerId: order.buyerId,
          buyerName: order.buyerName,
          buyerEmail: order.buyerEmail,
          gateway: "stripe",
          amount: order.totalAmount,
          currency: "usd",
          status: "paid",
          gatewayStatus: session.payment_status,
          paymentMethod: intent?.payment_method_types?.[0] ?? "card",
          validatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );

    const items = order.items as OrderItemDoc[];
    await collections
      .products()
      .bulkWrite(
        items.map((i) => ({
          updateOne: { filter: { _id: i.productId }, update: { $inc: { totalSales: 1 } } },
        })),
      );

    if (order.couponId) await redeemCoupon(order.couponId, order.buyerId);
  } catch (error) {
    console.error("Post-payment bookkeeping failed:", error instanceof Error ? error.message : error);
  }

  return { order: summarize(claimed) };
}