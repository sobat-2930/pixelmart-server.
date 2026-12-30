import type { Document, Filter } from "mongodb";
import { collections } from "../../config/db";
import type { OrderItemDoc } from "../../types";
import { pageMeta } from "../../utils/pagination";
import { escapeRegex } from "../../utils/product";

interface ListQuery {
  search?: string;
  status?: string;
  page: number;
  limit: number;
}

export async function listOrders({ search, status, page, limit }: ListQuery) {
  const filter: Filter<Document> = {};
  if (status) filter.orderStatus = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ orderId: pattern }, { buyerEmail: pattern }];
  }

  const orders = collections.orders();
  const [items, total] = await Promise.all([
    orders
      .find(filter, {
        projection: {
          orderId: 1,
          buyerName: 1,
          buyerEmail: 1,
          items: 1,
          subtotal: 1,
          discount: 1,
          totalAmount: 1,
          paymentStatus: 1,
          orderStatus: 1,
          createdAt: 1,
        },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    orders.countDocuments(filter),
  ]);

  return {
    orders: items.map((o) => ({
      ...o,
      items: (o.items as OrderItemDoc[]).map((i) => ({
        productId: i.productId,
        name: i.name,
        price: i.paidAmount,
        sellerName: i.sellerName,
      })),
    })),
    ...pageMeta(total, page, limit),
  };
}

// Only the fields needed for support and auditing. Card data is never stored.
export async function listPayments({ search, status, page, limit }: ListQuery) {
  const filter: Filter<Document> = {};
  if (status) filter.status = status;
  if (search) filter.transactionId = new RegExp(escapeRegex(search), "i");

  const payments = collections.payments();
  const [items, total] = await Promise.all([
    payments
      .find(filter, {
        projection: {
          transactionId: 1,
          orderId: 1,
          buyerName: 1,
          buyerEmail: 1,
          gateway: 1,
          amount: 1,
          currency: 1,
          status: 1,
          validatedAt: 1,
          gatewayStatus: 1,
          paymentMethod: 1,
        },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    payments.countDocuments(filter),
  ]);

  return { payments: items, ...pageMeta(total, page, limit) };
}