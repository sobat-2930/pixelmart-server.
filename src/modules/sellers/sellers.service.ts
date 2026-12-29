import { collections } from "../../config/db";
import { ApiError } from "../../utils/ApiError";
import { isValidId, toObjectId } from "../../utils/objectId";
import { PRODUCT_CARD_PROJECTION } from "../../utils/product";

export async function featuredCreators(limit: number) {
  const creators = await collections
    .products()
    .aggregate([
      { $match: { status: "approved" } },
      { $group: { _id: "$sellerId", productCount: { $sum: 1 } } },
      { $lookup: { from: "user", localField: "_id", foreignField: "_id", as: "seller" } },
      { $unwind: "$seller" },
      { $match: { "seller.role": "seller", "seller.status": { $ne: "blocked" } } },
      { $sort: { productCount: -1, _id: 1 } },
      { $limit: limit },
      {
        $project: {
          name: "$seller.name",
          image: "$seller.image",
          productCount: 1,
        },
      },
    ])
    .toArray();

  return { creators };
}

export async function getSellerProfile(id: string) {
  if (!isValidId(id)) throw new ApiError(404, "Seller not found");
  const sellerId = toObjectId(id);

  const seller = await collections
    .users()
    .findOne({ _id: sellerId, role: "seller" }, { projection: { name: 1, image: 1, bio: 1, status: 1 } });

  if (!seller || seller.status === "blocked") throw new ApiError(404, "Seller not found");

  const filter = { sellerId, status: "approved" };
  const [products, productCount] = await Promise.all([
    collections
      .products()
      .find(filter, { projection: PRODUCT_CARD_PROJECTION })
      .sort({ createdAt: -1, _id: -1 })
      .limit(36)
      .toArray(),
    collections.products().countDocuments(filter),
  ]);

  return {
    seller: {
      _id: seller._id,
      name: seller.name,
      image: seller.image,
      bio: seller.bio,
      productCount,
    },
    products,
  };
}