import type { RequestHandler } from "express";
import { z } from "zod";
import { currentUser } from "../../middlewares/auth";
import { parse } from "../../utils/validate";
import { createCheckoutSession, verifyPayment } from "./checkout.service";

const sessionSchema = z.object({
  productIds: z.array(z.string()).min(1, "Your cart is empty").max(20),
  couponCode: z.string().trim().max(30).optional(),
});

const verifySchema = z.object({
  sessionId: z.string().min(10).max(200),
});

export const postCheckoutSession: RequestHandler = async (req, res) => {
  const body = parse(sessionSchema, req.body);
  res.json(
    await createCheckoutSession(currentUser(req), {
      productIds: body.productIds,
      couponCode: body.couponCode || undefined,
    }),
  );
};

export const postVerifyPayment: RequestHandler = async (req, res) => {
  const { sessionId } = parse(verifySchema, req.body);
  res.json(await verifyPayment(currentUser(req), sessionId));
};