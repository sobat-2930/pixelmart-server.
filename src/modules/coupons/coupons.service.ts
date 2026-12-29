import { ObjectId, type Document } from "mongodb";
import { collections } from "../../config/db";
import { ApiError } from "../../utils/ApiError";
import { toCents } from "../../utils/money";
import { updateDoc } from "../../utils/mongo";
import { toObjectId } from "../../utils/objectId";

export type CouponType = "percent" | "fixed";

export interface CouponCheck {
  couponId: ObjectId;
  code: string;
  type: CouponType;
  value: number;
  discountCents: number;
}

// Used by the buyer checkout. Every rule is checked on the server.
export async function evaluateCoupon(
  codeInput: string,
  buyerId: string,
  totalCents: number,
): Promise<CouponCheck> {
  const code = codeInput.trim().toUpperCase();

  const holder = await collections
    .users()
    .findOne({ "coupons.code": code }, { projection: { coupons: { $elemMatch: { code } } } });
  const coupon = holder?.coupons?.[0];

  if (!coupon) throw new ApiError(404, "Coupon not found");
  if (!coupon.active) throw new ApiError(400, "This coupon is disabled");
  if (new Date(coupon.expiresAt) < new Date()) throw new ApiError(400, "This coupon has expired");
  if (coupon.usedCount >= coupon.usageLimit) {
    throw new ApiError(400, "This coupon has reached its usage limit");
  }
  if ((coupon.usedBy ?? []).some((id: ObjectId) => String(id) === buyerId)) {
    throw new ApiError(400, "You have already used this coupon");
  }
  if (totalCents < toCents(coupon.minOrder)) {
    throw new ApiError(400, `A minimum order of $${Number(coupon.minOrder).toFixed(2)} is required for this coupon`);
  }

  const raw =
    coupon.type === "percent"
      ? Math.floor((totalCents * coupon.value) / 100)
      : Math.min(toCents(coupon.value), totalCents);

  return {
    couponId: coupon._id as ObjectId,
    code,
    type: coupon.type as CouponType,
    value: coupon.value as number,
    discountCents: Math.min(raw, totalCents),
  };
}

// Counted only after a payment is verified. Each buyer can redeem a coupon once.
export async function redeemCoupon(couponId: ObjectId, buyerId: ObjectId): Promise<void> {
  await collections.users().updateOne(
    { coupons: { $elemMatch: { _id: couponId, usedBy: { $ne: buyerId } } } },
    updateDoc({ $inc: { "coupons.$.usedCount": 1 }, $addToSet: { "coupons.$.usedBy": buyerId } }),
  );
}

type CouponState = "active" | "expired" | "disabled" | "exhausted";

interface CouponLike {
  active: boolean;
  expiresAt: Date;
  usedCount: number;
  usageLimit: number;
}

function couponState(c: CouponLike): CouponState {
  if (!c.active) return "disabled";
  if (new Date(c.expiresAt) < new Date()) return "expired";
  if (c.usedCount >= c.usageLimit) return "exhausted";
  return "active";
}

export async function listCoupons(page: number, limit: number) {
  const [result] = await collections
    .users()
    .aggregate([
      { $match: { "coupons.0": { $exists: true } } },
      { $unwind: "$coupons" },
      { $replaceRoot: { newRoot: "$coupons" } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $facet: {
          items: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $project: { usedBy: 0 } }],
          total: [{ $count: "count" }],
        },
      },
    ])
    .toArray();

  const total: number = result?.total?.[0]?.count ?? 0;
  const items: Document[] = result?.items ?? [];
  const coupons = items.map((c) => ({ ...c, state: couponState(c as CouponLike) }));

  return { coupons, total, page, totalPages: Math.max(1, Math.ceil(total / limit)), limit };
}

interface CouponInput {
  code: string;
  type: CouponType;
  value: number;
  minOrder: number;
  usageLimit: number;
  expiresAt: string;
}

export async function createCoupon(adminId: string, input: CouponInput) {
  const exists = await collections
    .users()
    .findOne({ "coupons.code": input.code }, { projection: { _id: 1 } });
  if (exists) throw new ApiError(409, "A coupon with this code already exists");

  const coupon = {
    _id: new ObjectId(),
    code: input.code,
    type: input.type,
    value: input.value,
    minOrder: input.minOrder,
    usageLimit: input.usageLimit,
    usedCount: 0,
    usedBy: [] as ObjectId[],
    expiresAt: new Date(`${input.expiresAt}T23:59:59.999Z`),
    active: true,
    createdAt: new Date(),
  };

  await collections
    .users()
    .updateOne({ _id: new ObjectId(adminId) }, updateDoc({ $push: { coupons: coupon } }));
  return { message: "Coupon created", couponId: coupon._id };
}

export async function setCouponActive(idParam: string, active: boolean) {
  const id = toObjectId(idParam, "coupon id");
  const result = await collections
    .users()
    .updateOne({ "coupons._id": id }, updateDoc({ $set: { "coupons.$.active": active } }));
  if (result.matchedCount === 0) throw new ApiError(404, "Coupon not found");
  return { message: active ? "Coupon enabled" : "Coupon disabled" };
}

export async function deleteCoupon(idParam: string) {
  const id = toObjectId(idParam, "coupon id");
  const result = await collections
    .users()
    .updateOne({ "coupons._id": id }, updateDoc({ $pull: { coupons: { _id: id } } }));
  if (result.matchedCount === 0) throw new ApiError(404, "Coupon not found");
  return { message: "Coupon deleted" };
}