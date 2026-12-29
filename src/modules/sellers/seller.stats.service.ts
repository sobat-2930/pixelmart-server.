import { ObjectId, type Document } from "mongodb";
import { COMMISSION_RATE } from "../../config/constants";
import { collections } from "../../config/db";
import type { AuthUser } from "../../types";
import { isValidId } from "../../utils/objectId";

const round2 = (value: number) => Math.round(value * 100) / 100;

// One row per sold item of this seller, from successfully paid orders only.
const paidItemStages = (sellerId: ObjectId): Document[] => [
  { $match: { paymentStatus: "paid", "items.sellerId": sellerId } },
  { $unwind: "$items" },
  { $match: { "items.sellerId": sellerId } },
  {
    $addFields: {
      purchasedAt: { $ifNull: ["$validatedAt", "$createdAt"] },
      commission: { $round: [{ $multiply: ["$items.paidAmount", COMMISSION_RATE] }, 2] },
    },
  },
];

function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
}

export async function getSellerOverview(user: AuthUser) {
  const sellerId = new ObjectId(user.id);
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

  const [productAgg, salesAgg] = await Promise.all([
    collections
      .products()
      .aggregate([
        { $match: { sellerId } },
        {
          $facet: {
            byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
            rating: [
              { $match: { status: "approved", reviewCount: { $gt: 0 } } },
              { $group: { _id: null, average: { $avg: "$rating" } } },
            ],
          },
        },
      ])
      .toArray(),
    collections
      .orders()
      .aggregate([
        ...paidItemStages(sellerId),
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  sales: { $sum: 1 },
                  gross: { $sum: "$items.paidAmount" },
                  commission: { $sum: "$commission" },
                },
              },
            ],
            monthly: [
              { $match: { purchasedAt: { $gte: since } } },
              {
                $group: {
                  _id: { $dateToString: { format: "%Y-%m", date: "$purchasedAt" } },
                  sales: { $sum: 1 },
                  earnings: { $sum: { $subtract: ["$items.paidAmount", "$commission"] } },
                },
              },
              { $sort: { _id: 1 } },
            ],
            best: [
              {
                $group: {
                  _id: "$items.productId",
                  name: { $first: "$items.name" },
                  thumbnail: { $first: "$items.thumbnail" },
                  sales: { $sum: 1 },
                  earnings: { $sum: { $subtract: ["$items.paidAmount", "$commission"] } },
                },
              },
              { $sort: { sales: -1, earnings: -1, _id: 1 } },
              { $limit: 5 },
              { $project: { _id: 0, productId: "$_id", name: 1, thumbnail: 1, sales: 1, earnings: 1 } },
            ],
          },
        },
      ])
      .toArray(),
  ]);

  const p = productAgg[0];
  const s = salesAgg[0];

  const count = (status: string): number =>
    (p?.byStatus ?? []).find((row: Document) => row._id === status)?.count ?? 0;
  const approved = count("approved");
  const pending = count("pending");
  const rejected = count("rejected");

  const totals = s?.totals?.[0];

  const rows = new Map<string, { sales: number; earnings: number }>();
  (s?.monthly ?? []).forEach((r: Document) => rows.set(r._id, { sales: r.sales, earnings: r.earnings }));

  // Fill empty months with zero so the chart stays continuous (only once there is any data).
  const monthly =
    rows.size === 0
      ? []
      : Array.from({ length: 6 }, (_, i) => {
          const d = new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth() + i, 1));
          const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
          const row = rows.get(key);
          return { month: monthLabel(key), sales: row?.sales ?? 0, earnings: round2(row?.earnings ?? 0) };
        });

  return {
    stats: {
      totalProducts: approved + pending + rejected,
      approvedProducts: approved,
      pendingProducts: pending,
      rejectedProducts: rejected,
      totalSales: totals?.sales ?? 0,
      estimatedEarnings: round2((totals?.gross ?? 0) - (totals?.commission ?? 0)),
      averageRating: round2(p?.rating?.[0]?.average ?? 0),
    },
    monthly,
    bestSelling: (s?.best ?? []).map((b: Document) => ({ ...b, earnings: round2(b.earnings) })),
  };
}

export async function getSalesPage(user: AuthUser, page: number, limit: number) {
  const sellerId = new ObjectId(user.id);

  const [result] = await collections
    .orders()
    .aggregate([
      ...paidItemStages(sellerId),
      {
        $facet: {
          rows: [
            { $sort: { purchasedAt: -1, _id: -1, "items.productId": -1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                _id: { $concat: [{ $toString: "$_id" }, "-", { $toString: "$items.productId" }] },
                orderId: 1,
                productName: "$items.name",
                purchasedAt: 1,
                quantity: { $literal: 1 },
                grossSale: "$items.paidAmount",
                commission: 1,
                netEarnings: { $round: [{ $subtract: ["$items.paidAmount", "$commission"] }, 2] },
              },
            },
          ],
          count: [{ $count: "total" }],
          totals: [
            {
              $group: {
                _id: null,
                gross: { $sum: "$items.paidAmount" },
                commission: { $sum: "$commission" },
              },
            },
          ],
        },
      },
    ])
    .toArray();

  const total: number = result?.count?.[0]?.total ?? 0;
  const gross = round2(result?.totals?.[0]?.gross ?? 0);
  const commission = round2(result?.totals?.[0]?.commission ?? 0);

  return {
    rows: result?.rows ?? [],
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    limit,
    totals: { gross, commission, net: round2(gross - commission) },
  };
}

interface ReviewQuery {
  productId?: string;
  rating?: number;
  page: number;
  limit: number;
}

export async function getSellerReviews(user: AuthUser, query: ReviewQuery) {
  const { productId, rating, page, limit } = query;

  const owned = await collections
    .products()
    .find({ sellerId: new ObjectId(user.id) }, { projection: { _id: 1 } })
    .toArray();

  let ids = owned.map((p) => p._id as ObjectId);
  if (productId) {
    ids = isValidId(productId) ? ids.filter((id) => String(id) === productId) : [];
  }

  const filter: Document = { productId: { $in: ids } };
  if (rating !== undefined) filter.rating = rating;

  const reviews = collections.reviews();
  const [items, total] = await Promise.all([
    reviews
      .find(filter, {
        projection: { productId: 1, productName: 1, reviewerName: 1, rating: 1, comment: 1, createdAt: 1 },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    reviews.countDocuments(filter),
  ]);

  return { reviews: items, total, page, totalPages: Math.max(1, Math.ceil(total / limit)), limit };
}