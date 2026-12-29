import type { Db, IndexSpecification } from "mongodb";

interface IndexOptions {
  unique?: boolean;
  sparse?: boolean;
}

type IndexDef = [collection: string, spec: IndexSpecification, options?: IndexOptions];

const definitions: IndexDef[] = [
  ["categories", { name: 1 }, { unique: true }],

  ["products", { status: 1, createdAt: -1 }],
  ["products", { status: 1, category: 1, finalPrice: 1 }],
  ["products", { status: 1, finalPrice: 1 }],
  ["products", { status: 1, totalSales: -1, rating: -1 }],
  ["products", { status: 1, rating: -1 }],
  ["products", { sellerId: 1, status: 1, createdAt: -1 }],

  ["reviews", { productId: 1, buyerId: 1 }, { unique: true }],
  ["reviews", { productId: 1, createdAt: -1 }],
  ["reviews", { createdAt: -1 }],
  ["reviews", { buyerId: 1 }],

  ["orders", { orderId: 1 }, { unique: true }],
  ["orders", { stripeSessionId: 1 }, { unique: true, sparse: true }],
  ["orders", { buyerId: 1, createdAt: -1 }],
  ["orders", { "items.productId": 1, paymentStatus: 1 }],
  ["orders", { "items.sellerId": 1, paymentStatus: 1 }],
  ["orders", { createdAt: -1 }],
  ["orders", { buyerId: 1, paymentStatus: 1, createdAt: -1 }],

  ["payments", { transactionId: 1 }, { unique: true, sparse: true }],
  ["payments", { orderId: 1 }],
  ["payments", { status: 1, createdAt: -1 }],

  ["user", { role: 1, status: 1 }],
  ["user", { createdAt: -1 }],
  ["user", { "sellerApplication.status": 1 }, { sparse: true }],
    ["user", { "coupons.code": 1 }, { unique: true, sparse: true }],
 
];

export async function ensureIndexes(db: Db): Promise<void> {
  const results = await Promise.allSettled(
    definitions.map(([name, spec, options]) => db.collection(name).createIndex(spec, options ?? {})),
  );
  results.forEach((result, i) => {
    if (result.status === "rejected") {
      const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.warn(`Index skipped on "${definitions[i][0]}": ${reason}`);
    }
  });
}