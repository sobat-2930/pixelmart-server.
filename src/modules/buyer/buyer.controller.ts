import type { RequestHandler } from "express";
import { z } from "zod";
import { currentUser } from "../../middlewares/auth";
import { parse } from "../../utils/validate";
import { getBuyerOrders, getBuyerOverview, getBuyerReviews } from "./buyer.service";

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(8),
});

export const getOverview: RequestHandler = async (req, res) => {
  res.json(await getBuyerOverview(currentUser(req)));
};

export const getOrders: RequestHandler = async (req, res) => {
  const { page, limit } = parse(pageSchema, req.query);
  res.json(await getBuyerOrders(currentUser(req), page, limit));
};

export const getReviews: RequestHandler = async (req, res) => {
  res.json(await getBuyerReviews(currentUser(req)));
};