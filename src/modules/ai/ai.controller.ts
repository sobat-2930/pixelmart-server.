import type { RequestHandler } from "express";
import { z } from "zod";
import { parse } from "../../utils/validate";
import { recommendProducts } from "./ai.service";

const schema = z.object({
  query: z.string().trim().min(3, "Describe what you need (at least 3 characters)").max(300),
});

export const postRecommend: RequestHandler = async (req, res) => {
  const { query } = parse(schema, req.body);
  res.json(await recommendProducts(query));
};