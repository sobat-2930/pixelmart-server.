import type { RequestHandler } from "express";
import { z } from "zod";
import { currentUser } from "../../middlewares/auth";
import { parse } from "../../utils/validate";
import { fromCents } from "../../utils/money";
import { buildCart } from "../checkout/cart.service";
import {
  createCoupon,
  deleteCoupon,
  evaluateCoupon,
  listCoupons,
  setCouponActive,
} from "./coupons.service";

const validateSchema = z.object({
  code: z.string().trim().min(1, "Enter a coupon code").max(30),
  productIds: z.array(z.string()).min(1).max(20),
});

const createSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, "Use 3 to 20 letters or numbers"),
    type: z.enum(["percent", "fixed"]),
    value: z.number().positive("Discount value must be greater than 0"),
    minOrder: z.number().min(0),
    usageLimit: z.number().int().min(1),
    expiresAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Expiry date must be YYYY-MM-DD")
      .refine((v) => new Date(`${v}T23:59:59.999Z`) > new Date(), "Expiry date must be in the future"),
  })
  .refine((d) => d.type !== "percent" || d.value <= 90, {
    message: "Percentage cannot be more than 90",
    path: ["value"],
  });

const patchSchema = z.object({ active: z.boolean() });

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(8),
});

export const postValidateCoupon: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const { code, productIds } = parse(validateSchema, req.body);
  const cart = await buildCart(user, productIds);
  const coupon = await evaluateCoupon(code, user.id, cart.totalCents);

  res.json({
    coupon: {
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      discountAmount: fromCents(coupon.discountCents),
    },
  });
};

export const getAdminCoupons: RequestHandler = async (req, res) => {
  const { page, limit } = parse(listSchema, req.query);
  res.json(await listCoupons(page, limit));
};

export const postAdminCoupon: RequestHandler = async (req, res) => {
  const body = parse(createSchema, req.body);
  res.status(201).json(await createCoupon(currentUser(req).id, body));
};

export const patchAdminCoupon: RequestHandler = async (req, res) => {
  const { active } = parse(patchSchema, req.body);
  res.json(await setCouponActive(String(req.params.id), active));
};

export const removeAdminCoupon: RequestHandler = async (req, res) => {
  res.json(await deleteCoupon(String(req.params.id)));
};