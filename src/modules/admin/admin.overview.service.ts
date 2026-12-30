import type { Document } from "mongodb";
import { collections } from "../../config/db";
import { lastMonths, monthsStart } from "../../utils/months";

const round2 = (value: number) => Math.round(value * 100) / 100;

// Fills empty months with zero so charts stay continuous, but only once there is real data.
function fillMonths(rows: Document[], pick: (row: Document | undefined) => Document, count = 6) {
  if (rows.length === 0) return [];
  const byKey = new Map<string, Document>(rows.map((r) => [String(r._id), r] as [string, Document]));
  return lastMonths(count).map(({ key, label }) => ({ month: label, ...pick(byKey.get(key)) }));
}

export async function getAdminOverview() {
  const since = monthsStart(6);

  const [roleRows, productRows, pendingApplications, orderRows, registrationRows, categories] =
    await Promise.all([
      collections
        .users()
        .aggregate([{ $group: { _id: { $ifNull: ["$role", "buyer"] }, count: { $sum: 1 } } }])
        .toArray(),
      collections
        .products()
        .aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
        .toArray(),
      collections.users().countDocuments({ "sellerApplication.status": "pending" }),
      collections
        .orders()
        .aggregate([
          { $match: { paymentStatus: "paid" } },
          { $addFields: { paidAt: { $ifNull: ["$validatedAt", "$createdAt"] } } },
          {
            $facet: {
              totals: [{ $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: "$totalAmount" } } }],
              monthly: [
                { $match: { paidAt: { $gte: since } } },
                {
                  $group: {
                    _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } },
                    sales: { $sum: 1 },
                    revenue: { $sum: "$totalAmount" },
                  },
                },
              ],
            },
          },
        ])
        .toArray(),
      collections
        .users()
        .aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, users: { $sum: 1 } } },
        ])
        .toArray(),
      collections
        .products()
        .aggregate([
          { $match: { status: "approved" } },
          { $group: { _id: "$category", value: { $sum: 1 } } },
          { $sort: { value: -1, _id: 1 } },
          { $project: { _id: 0, name: "$_id", value: 1 } },
        ])
        .toArray(),
    ]);

  const countBy = (rows: Document[], key: string): number =>
    (rows.find((r) => r._id === key)?.count as number | undefined) ?? 0;
  const sum = (rows: Document[]): number => rows.reduce((acc, r) => acc + (r.count as number), 0);

  const facet = orderRows[0];
  const totals = facet?.totals?.[0];

  return {
    stats: {
      totalUsers: sum(roleRows),
      totalSellers: countBy(roleRows, "seller"),
      totalBuyers: countBy(roleRows, "buyer"),
      totalProducts: sum(productRows),
      pendingApprovals: countBy(productRows, "pending") + pendingApplications,
      totalOrders: totals?.orders ?? 0,
      grossRevenue: round2(totals?.revenue ?? 0),
    },
    monthly: fillMonths(facet?.monthly ?? [], (r) => ({
      sales: r?.sales ?? 0,
      revenue: round2(r?.revenue ?? 0),
    })),
    registrations: fillMonths(registrationRows, (r) => ({ users: r?.users ?? 0 })),
    categories,
  };
}