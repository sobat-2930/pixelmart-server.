import { ObjectId } from "mongodb";
import { collections } from "../../config/db";
import type { AuthUser } from "../../types";
import { ApiError } from "../../utils/ApiError";
import { toCents } from "../../utils/money";
import { isValidId } from "../../utils/objectId";
import { computeFinalPrice } from "../../utils/product";

export interface CartLine {
  productId: ObjectId;
  sellerId: ObjectId;
  sellerName: string;
  name: string;
  thumbnail: string;
  listCents: number;
  priceCents: number;
}

export interface CartSummary {
  lines: CartLine[];
  subtotalCents: number;
  productDiscountCents: number;
  totalCents: number;
}

// Builds the cart from the database only. Prices sent by the client are never used.
export async function buildCart(user: AuthUser, productIds: string[]): Promise<CartSummary> {
  const unique = Array.from(new Set(productIds));
  if (unique.length === 0) throw new ApiError(400, "Your cart is empty");
  if (!unique.every(isValidId)) throw new ApiError(400, "One or more products are invalid");

  const ids = unique.map((id) => new ObjectId(id));
  const products = await collections
    .products()
    .find(
      { _id: { $in: ids }, status: "approved" },
      { projection: { name: 1, thumbnail: 1, price: 1, discountPrice: 1, sellerId: 1, sellerName: 1 } },
    )
    .toArray();

  if (products.length !== ids.length) {
    throw new ApiError(400, "Some products in your cart are no longer available");
  }
  if (products.some((p) => String(p.sellerId) === user.id)) {
    throw new ApiError(403, "You cannot buy your own product");
  }

  const owned = await collections
    .orders()
    .findOne(
      { buyerId: new ObjectId(user.id), paymentStatus: "paid", "items.productId": { $in: ids } },
      { projection: { _id: 1 } },
    );
  if (owned) {
    throw new ApiError(409, "You already own one or more products in your cart. Remove them to continue.");
  }

  const byId = new Map(products.map((p) => [String(p._id), p]));
  const lines: CartLine[] = unique.map((id) => {
    const p = byId.get(id)!;
    return {
      productId: p._id,
      sellerId: p.sellerId,
      sellerName: p.sellerName,
      name: p.name,
      thumbnail: p.thumbnail,
      listCents: toCents(p.price),
      priceCents: toCents(computeFinalPrice(p.price, p.discountPrice)),
    };
  });

  const subtotalCents = lines.reduce((sum, l) => sum + l.listCents, 0);
  const totalCents = lines.reduce((sum, l) => sum + l.priceCents, 0);

  return {
    lines,
    subtotalCents,
    productDiscountCents: subtotalCents - totalCents,
    totalCents,
  };
}