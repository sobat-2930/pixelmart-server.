import type { RequestHandler } from "express";
import { z } from "zod";
import { currentUser } from "../../middlewares/auth";
import { parse } from "../../utils/validate";
import {
  createReview,
  deleteReview,
  getEligibility,
  latestReviews,
  listProductReviews,
  updateReview,
} from "./reviews.service";

const createSchema = z.object({
  productId: z.string().min(1, "productId is required"),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10, "Comment must be at least 10 characters").max(1000),
});

const updateSchema = createSchema.omit({ productId: true });

const latestSchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).default(4),
});

export const getProductReviews: RequestHandler = async (req, res) => {
  res.json({ reviews: await listProductReviews(String(req.params.id)) });
};

export const getLatestReviews: RequestHandler = async (req, res) => {
  const { limit } = parse(latestSchema, req.query);
  res.json(await latestReviews(limit));
};

export const getReviewEligibility: RequestHandler = async (req, res) => {
  res.json(await getEligibility(currentUser(req), String(req.params.productId)));
};

export const postReview: RequestHandler = async (req, res) => {
  const body = parse(createSchema, req.body);
  res.status(201).json(await createReview(currentUser(req), body));
};

export const patchReview: RequestHandler = async (req, res) => {
  const body = parse(updateSchema, req.body);
  res.json(await updateReview(currentUser(req), String(req.params.id), body));
};

export const removeReview: RequestHandler = async (req, res) => {
  res.json(await deleteReview(currentUser(req), String(req.params.id)));
};