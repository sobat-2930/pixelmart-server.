import type { RequestHandler } from "express";
import { listActiveCategories } from "./categories.service";

export const getCategories: RequestHandler = async (_req, res) => {
  res.json({ categories: await listActiveCategories() });
};