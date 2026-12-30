import type { Document } from "mongodb";
import { collections } from "../../config/db";
import { ApiError } from "../../utils/ApiError";
import { updateDoc } from "../../utils/mongo";
import { toObjectId } from "../../utils/objectId";
import { pageMeta } from "../../utils/pagination";

export async function listApplications(status: string | undefined, page: number, limit: number) {
  const match: Document = { sellerApplication: { $exists: true } };
  if (status) match["sellerApplication.status"] = status;

  const [result] = await collections
    .users()
    .aggregate([
      { $match: match },
      { $sort: { "sellerApplication.createdAt": -1, _id: -1 } },
      {
        $facet: {
          items: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                _id: "$sellerApplication._id",
                userName: "$name",
                userEmail: "$email",
                storeName: "$sellerApplication.storeName",
                storeDescription: "$sellerApplication.storeDescription",
                phone: "$sellerApplication.phone",
                productTypes: "$sellerApplication.productTypes",
                portfolioUrl: "$sellerApplication.portfolioUrl",
                status: "$sellerApplication.status",
                rejectionReason: "$sellerApplication.rejectionReason",
                createdAt: "$sellerApplication.createdAt",
              },
            },
          ],
          total: [{ $count: "count" }],
        },
      },
    ])
    .toArray();

  const total: number = result?.total?.[0]?.count ?? 0;
  return { applications: result?.items ?? [], ...pageMeta(total, page, limit) };
}

export async function approveApplication(idParam: string) {
  const id = toObjectId(idParam, "application id");

  // One atomic update: the role changes to seller only for a pending application of a buyer.
  const result = await collections.users().updateOne(
    {
      "sellerApplication._id": id,
      "sellerApplication.status": "pending",
      role: { $in: ["buyer", null] },
    },
    updateDoc({
      $set: {
        role: "seller",
        "sellerApplication.status": "approved",
        "sellerApplication.reviewedAt": new Date(),
      },
      $unset: { "sellerApplication.rejectionReason": "" },
    }),
  );

  if (result.matchedCount === 0) throw new ApiError(409, "Application not found or already reviewed");
  return { message: "Application approved. The user is now a seller." };
}

export async function rejectApplication(idParam: string, reason: string) {
  const id = toObjectId(idParam, "application id");

  const result = await collections.users().updateOne(
    { "sellerApplication._id": id, "sellerApplication.status": "pending" },
    updateDoc({
      $set: {
        "sellerApplication.status": "rejected",
        "sellerApplication.rejectionReason": reason,
        "sellerApplication.reviewedAt": new Date(),
      },
    }),
  );

  if (result.matchedCount === 0) throw new ApiError(409, "Application not found or already reviewed");
  return { message: "Application rejected" };
}