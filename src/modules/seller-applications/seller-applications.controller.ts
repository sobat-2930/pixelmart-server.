import type { RequestHandler } from "express";
import { z } from "zod";
import { currentUser } from "../../middlewares/auth";
import { isHttpUrl } from "../../utils/url";
import { parse } from "../../utils/validate";
import { getMyApplication, submitApplication } from "./seller-applications.service";

const schema = z.object({
  storeName: z.string().trim().min(3, "Store name must be at least 3 characters").max(60),
  storeDescription: z.string().trim().min(30, "Describe your store in at least 30 characters").max(1000),
  phone: z.string().trim().regex(/^[0-9+\-\s]{7,15}$/, "Enter a valid phone number"),
  productTypes: z.string().trim().min(2, "Tell us what you plan to sell").max(120),
  portfolioUrl: z.string().trim().max(300).refine(isHttpUrl, "Enter a valid link").optional(),
});

export const getMine: RequestHandler = async (req, res) => {
  res.json(await getMyApplication(currentUser(req)));
};

export const postApplication: RequestHandler = async (req, res) => {
  const body = parse(schema, req.body);
  res.status(201).json(await submitApplication(currentUser(req), body));
};