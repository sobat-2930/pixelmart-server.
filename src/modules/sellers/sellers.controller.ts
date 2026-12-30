import type { RequestHandler } from "express";
import { z } from "zod";
import { parse } from "../../utils/validate";
import { featuredCreators, getSellerProfile } from "./sellers.service";

const limitSchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).default(4),
});

export const getFeaturedCreators: RequestHandler = async (req, res) => {
  const { limit } = parse(limitSchema, req.query);
  res.json(await featuredCreators(limit));
};

export const getSeller: RequestHandler = async (req, res) => {
  res.json(await getSellerProfile(String(req.params.id)));
};