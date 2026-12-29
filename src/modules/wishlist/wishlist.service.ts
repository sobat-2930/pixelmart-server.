import { ObjectId } from "mongodb";
import { collections } from "../../config/db";
import type { AuthUser } from "../../types";
import { ApiError } from "../../utils/ApiError";
import { updateDoc } from "../../utils/mongo";
import { toObjectId } from "../../utils/objectId";
import { PRODUCT_CARD_PROJECTION } from "../../utils/product";

async function readIds(user: AuthUser): Promise<ObjectId[]> {
  const doc = await collections
    .users()
    .findOne({ _id: new ObjectId(user.id) }, { projection: { wishlist: 1 } });
  return (doc?.wishlist ?? []) as ObjectId[];
}

export async function getWishlistIds(user: AuthUser) {
  return { ids: (await readIds(user)).map(String) };
}

export async function getWishlistProducts(user: AuthUser) {
  const ids = await readIds(user);
  if (ids.length === 0) return { products: [] };

  const products = await collections
    .products()
    .find({ _id: { $in: ids }, status: "approved" }, { projection: PRODUCT_CARD_PROJECTION })
    .toArray();
  return { products };
}

export async function addToWishlist(user: AuthUser, productIdParam: string) {
  const productId = toObjectId(productIdParam, "product id");
  const product = await collections
    .products()
    .findOne({ _id: productId, status: "approved" }, { projection: { _id: 1 } });
  if (!product) throw new ApiError(404, "Product not found");

  // $addToSet never inserts the same product twice.
  await collections
    .users()
    .updateOne({ _id: new ObjectId(user.id) }, updateDoc({ $addToSet: { wishlist: productId } }));
  return { message: "Saved to wishlist" };
}

export async function removeFromWishlist(user: AuthUser, productIdParam: string) {
  const productId = toObjectId(productIdParam, "product id");
  await collections
    .users()
    .updateOne({ _id: new ObjectId(user.id) }, updateDoc({ $pull: { wishlist: productId } }));
  return { message: "Removed from wishlist" };
}