import { MongoServerError, ObjectId } from "mongodb";
import { collections } from "../../config/db";
import type { AuthUser } from "../../types";
import { ApiError } from "../../utils/ApiError";
import { isValidId, toObjectId } from "../../utils/objectId";

export async function recalcProductRating(productId: ObjectId): Promise<void> {
  const [stats] = await collections
    .reviews()
    .aggregate([
      { $match: { productId } },
      { $group: { _id: "$productId", average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .toArray();

  await collections.products().updateOne(
    { _id: productId },
    {
      $set: {
        rating: stats ? Math.round(stats.average * 10) / 10 : 0,
        reviewCount: stats ? stats.count : 0,
      },
    },
  );
}

export async function listProductReviews(productId: string, limit = 50) {
  if (!isValidId(productId)) return [];
  return collections
    .reviews()
    .find(
      { productId: new ObjectId(productId) },
      { projection: { reviewerName: 1, reviewerImage: 1, rating: 1, comment: 1, createdAt: 1 } },
    )
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .toArray();
}

export async function latestReviews(limit: number) {
  const reviews = await collections
    .reviews()
    .find({}, { projection: { reviewerName: 1, rating: 1, comment: 1, productName: 1 } })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .toArray();
  return { reviews };
}

async function hasPurchased(buyerId: ObjectId, productId: ObjectId): Promise<boolean> {
  const order = await collections
    .orders()
    .findOne(
      { buyerId, paymentStatus: "paid", "items.productId": productId },
      { projection: { _id: 1 } },
    );
  return Boolean(order);
}

async function findProductOrFail(productId: ObjectId) {
  const product = await collections
    .products()
    .findOne({ _id: productId }, { projection: { name: 1, sellerId: 1 } });
  if (!product) throw new ApiError(404, "Product not found");
  return product;
}

export async function getEligibility(user: AuthUser, productIdParam: string) {
  const productId = toObjectId(productIdParam, "product id");
  const buyerId = new ObjectId(user.id);
  const product = await findProductOrFail(productId);

  if (String(product.sellerId) === user.id) {
    return { eligible: false, reason: "You cannot review your own product.", myReview: null };
  }

  const myReview = await collections
    .reviews()
    .findOne({ productId, buyerId }, { projection: { rating: 1, comment: 1 } });

  const purchased = await hasPurchased(buyerId, productId);
  if (!purchased && !myReview) {
    return { eligible: false, reason: "Purchase this product to leave a review.", myReview: null };
  }

  return {
    eligible: true,
    myReview: myReview
      ? { _id: myReview._id, rating: myReview.rating, comment: myReview.comment }
      : null,
  };
}

interface ReviewInput {
  productId: string;
  rating: number;
  comment: string;
}

export async function createReview(user: AuthUser, input: ReviewInput) {
  const productId = toObjectId(input.productId, "product id");
  const buyerId = new ObjectId(user.id);
  const product = await findProductOrFail(productId);

  if (String(product.sellerId) === user.id) {
    throw new ApiError(403, "You cannot review your own product");
  }
  if (!(await hasPurchased(buyerId, productId))) {
    throw new ApiError(403, "Only verified buyers who purchased this product can review it");
  }

  const now = new Date();
  try {
    const result = await collections.reviews().insertOne({
      productId,
      buyerId,
      reviewerName: user.name,
      reviewerImage: user.image ?? null,
      productName: product.name,
      rating: input.rating,
      comment: input.comment,
      createdAt: now,
      updatedAt: now,
    });
    await recalcProductRating(productId);
    return { message: "Review submitted", reviewId: result.insertedId };
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new ApiError(409, "You have already reviewed this product");
    }
    throw error;
  }
}

async function findOwnedReview(user: AuthUser, reviewIdParam: string) {
  const reviewId = toObjectId(reviewIdParam, "review id");
  const review = await collections.reviews().findOne({ _id: reviewId });
  if (!review) throw new ApiError(404, "Review not found");
  if (String(review.buyerId) !== user.id) {
    throw new ApiError(403, "You can only change your own reviews");
  }
  return review;
}

export async function updateReview(
  user: AuthUser,
  reviewIdParam: string,
  input: { rating: number; comment: string },
) {
  const review = await findOwnedReview(user, reviewIdParam);
  await collections
    .reviews()
    .updateOne(
      { _id: review._id },
      { $set: { rating: input.rating, comment: input.comment, updatedAt: new Date() } },
    );
  await recalcProductRating(review.productId);
  return { message: "Review updated" };
}

export async function deleteReview(user: AuthUser, reviewIdParam: string) {
  const review = await findOwnedReview(user, reviewIdParam);
  await collections.reviews().deleteOne({ _id: review._id });
  await recalcProductRating(review.productId);
  return { message: "Review deleted" };
}