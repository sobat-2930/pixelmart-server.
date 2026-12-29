import type { RequestHandler } from "express";
import { z } from "zod";
import { parse } from "../../utils/validate";
import { compareProducts, getProductById, listProducts, listTrending } from "./products.service";

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  fileType: z.string().trim().max(10).optional(),
  sort: z.enum(["recent", "popular", "price_asc", "price_desc"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
});

const trendingSchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(6),
});

const compareSchema = z.object({
  ids: z.string().min(1, "ids is required"),
});

export const getProducts: RequestHandler = async (req, res) => {
  const query = parse(listQuerySchema, req.query);
  res.json(await listProducts(query));
};

export const getTrending: RequestHandler = async (req, res) => {
  const { limit } = parse(trendingSchema, req.query);
  res.json(await listTrending(limit));
};

export const getCompare: RequestHandler = async (req, res) => {
  const { ids } = parse(compareSchema, req.query);
  res.json(await compareProducts(ids));
};

export const getProduct: RequestHandler = async (req, res) => {
  res.json({ product: await getProductById(String(req.params.id)) });
};