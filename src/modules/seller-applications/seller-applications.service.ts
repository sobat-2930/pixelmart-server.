import { ObjectId } from "mongodb";
import { collections } from "../../config/db";
import type { AuthUser } from "../../types";
import { ApiError } from "../../utils/ApiError";

interface ApplicationInput {
  storeName: string;
  storeDescription: string;
  phone: string;
  productTypes: string;
  portfolioUrl?: string;
}

export async function getMyApplication(user: AuthUser) {
  const doc = await collections
    .users()
    .findOne({ _id: new ObjectId(user.id) }, { projection: { sellerApplication: 1 } });
  return { application: doc?.sellerApplication ?? null };
}

export async function submitApplication(user: AuthUser, input: ApplicationInput) {
  const application = {
    _id: new ObjectId(),
    storeName: input.storeName,
    storeDescription: input.storeDescription,
    phone: input.phone,
    productTypes: input.productTypes,
    ...(input.portfolioUrl ? { portfolioUrl: input.portfolioUrl } : {}),
    status: "pending",
    createdAt: new Date(),
  };

  // One atomic update: allowed only if there is no application yet, or the last one was rejected.
  const result = await collections.users().updateOne(
    {
      _id: new ObjectId(user.id),
      role: "buyer",
      $or: [{ sellerApplication: { $exists: false } }, { "sellerApplication.status": "rejected" }],
    },
    { $set: { sellerApplication: application } },
  );

  if (result.matchedCount === 0) {
    throw new ApiError(409, "You already have an active seller application");
  }
  return { application };
}