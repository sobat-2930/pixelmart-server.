import { ObjectId } from "mongodb";
import { collections } from "../../config/db";
import type { AuthUser, OrderItemDoc } from "../../types";

export async function getBuyerOverview(user: AuthUser) {
  const buyerId = new ObjectId(user.id);
  const orders = collections.orders();
  const paid = { buyerId, paymentStatus: "paid" };

  const [totals, owned, totalReviews, recent, downloads] = await Promise.all([
    orders
      .aggregate([
        { $match: paid },
        { $group: { _id: null, totalPurchases: { $sum: 1 }, totalSpent: { $sum: "$totalAmount" } } },
      ])
      .toArray(),
    orders
      .aggregate([{ $match: paid }, { $unwind: "$items" }, { $group: { _id: "$items.productId" } }, { $count: "count" }])
      .toArray(),
    collections.reviews().countDocuments({ buyerId }),
    orders
      .find(paid, {
        projection: { orderId: 1, createdAt: 1, totalAmount: 1, paymentStatus: 1, orderStatus: 1, items: 1 },
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .toArray(),
    orders
      .aggregate([
        { $match: paid },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            name: { $first: "$items.name" },
            thumbnail: { $first: "$items.thumbnail" },
            accessedAt: { $max: "$items.lastAccessedAt" },
            purchasedAt: { $max: "$createdAt" },
          },
        },
        { $sort: { accessedAt: -1, purchasedAt: -1, _id: 1 } },
        { $limit: 6 },
        { $project: { _id: 0, productId: "$_id", name: 1, thumbnail: 1, accessedAt: 1 } },
      ])
      .toArray(),
  ]);

  return {
    stats: {
      totalPurchases: totals[0]?.totalPurchases ?? 0,
      totalSpent: Math.round((totals[0]?.totalSpent ?? 0) * 100) / 100,
      downloadableProducts: owned[0]?.count ?? 0,
      totalReviews,
    },
    recentPurchases: recent.map((o) => ({
      _id: o._id,
      orderId: o.orderId,
      createdAt: o.createdAt,
      totalAmount: o.totalAmount,
      paymentStatus: o.paymentStatus,
      orderStatus: o.orderStatus,
      itemCount: (o.items as OrderItemDoc[]).length,
    })),
    recentDownloads: downloads,
  };
}

export async function getBuyerOrders(user: AuthUser, page: number, limit: number) {
  const filter = { buyerId: new ObjectId(user.id), paymentStatus: { $in: ["paid", "failed"] } };

  const [orders, total] = await Promise.all([
    collections
      .orders()
      .find(filter, {
        projection: {
          orderId: 1,
          createdAt: 1,
          items: 1,
          subtotal: 1,
          discount: 1,
          totalAmount: 1,
          paymentStatus: 1,
          orderStatus: 1,
          transactionId: 1,
          paymentGateway: 1,
          validatedAt: 1,
        },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    collections.orders().countDocuments(filter),
  ]);

  return {
    orders: orders.map((o) => ({
      ...o,
      items: (o.items as OrderItemDoc[]).map((i) => ({
        productId: i.productId,
        name: i.name,
        thumbnail: i.thumbnail,
        price: i.price,
        sellerName: i.sellerName,
      })),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    limit,
  };
}

export async function getBuyerReviews(user: AuthUser) {
  const buyerId = new ObjectId(user.id);

  const reviews = await collections
    .reviews()
    .aggregate([
      { $match: { buyerId } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: "products",
          localField: "productId",
          foreignField: "_id",
          as: "product",
          pipeline: [{ $project: { thumbnail: 1 } }],
        },
      },
      { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          productId: 1,
          productName: 1,
          productThumbnail: "$product.thumbnail",
          rating: 1,
          comment: 1,
          createdAt: 1,
        },
      },
    ])
    .toArray();

  const reviewedIds = reviews.map((r) => r.productId as ObjectId);

  const reviewable = await collections
    .orders()
    .aggregate([
      { $match: { buyerId, paymentStatus: "paid" } },
      { $unwind: "$items" },
      { $match: { "items.productId": { $nin: reviewedIds } } },
      {
        $group: {
          _id: "$items.productId",
          name: { $first: "$items.name" },
          thumbnail: { $first: "$items.thumbnail" },
        },
      },
      { $project: { _id: 0, productId: "$_id", name: 1, thumbnail: 1 } },
      { $sort: { name: 1 } },
    ])
    .toArray();

  return { reviews, reviewable };
}