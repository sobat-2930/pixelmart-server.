import { ObjectId } from "mongodb";
import { collections } from "../../config/db";
import type { AuthUser } from "../../types";
import { ApiError } from "../../utils/ApiError";
import { updateDoc } from "../../utils/mongo";
import { toObjectId } from "../../utils/objectId";
import { pageMeta } from "../../utils/pagination";
import { recalcProductRating } from "../reviews/reviews.service";

export async function listAdminReviews(page: number, limit: number) {
  const reviews = collections.reviews();
  const [items, total] = await Promise.all([
    reviews
      .find({}, { projection: { reviewerName: 1, productId: 1, productName: 1, rating: 1, comment: 1, createdAt: 1 } })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    reviews.countDocuments(),
  ]);

  return { reviews: items, ...pageMeta(total, page, limit) };
}

export async function removeReview(admin: AuthUser, idParam: string, reason: string) {
  const id = toObjectId(idParam, "review id");
  const review = await collections.reviews().findOne({ _id: id });
  if (!review) throw new ApiError(404, "Review not found");

  await collections.reviews().deleteOne({ _id: id });
  await recalcProductRating(review.productId as ObjectId);

  // The moderation reason is kept in the acting admin's record (no extra collection needed).
  await collections.users().updateOne(
    { _id: new ObjectId(admin.id) },
    updateDoc({
      $push: {
        moderationLog: {
          $each: [
            {
              reviewId: id,
              productId: review.productId,
              reviewerId: review.buyerId,
              reason,
              removedAt: new Date(),
            },
          ],
          $slice: -200,
        },
      },
    }),
  );

  return { message: "Review removed" };
}