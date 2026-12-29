import type { RequestHandler } from "express";
import { z } from "zod";
import { FILE_TYPES, MAX_PREVIEW_IMAGES, MAX_TAGS } from "../../config/constants";
import { currentUser } from "../../middlewares/auth";
import { ApiError } from "../../utils/ApiError";
import { discardUpload } from "../../utils/files";
import { isHttpUrl } from "../../utils/url";
import { parse } from "../../utils/validate";
import { getSellerProfile } from "../sellers/sellers.service";
import {
  archiveSellerProduct,
  createSellerProduct,
  getSellerProduct,
  listSellerProducts,
  updateSellerProduct,
} from "./seller.products.service";
import { getSalesPage, getSellerOverview, getSellerReviews } from "./seller.stats.service";

const httpUrl = z.string().trim().max(500).refine(isHttpUrl, "Enter a valid image link");

const productSchema = z
  .object({
    name: z.string().trim().min(3, "Product name must be at least 3 characters").max(120),
    category: z.string().trim().min(1, "Select a category").max(60),
    shortDescription: z.string().trim().min(10, "Short description must be at least 10 characters").max(200),
    description: z.string().trim().min(50, "Full description must be at least 50 characters").max(10000),
    thumbnail: httpUrl,
    previewImages: z.array(httpUrl).min(1, "Add at least one preview image").max(MAX_PREVIEW_IMAGES),
    price: z.coerce.number().positive("Enter a valid regular price").max(100000),
    discountPrice: z.coerce.number().positive("Enter a valid discount price").optional(),
    tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).min(1, "Add at least one tag").max(MAX_TAGS),
    fileType: z
      .string()
      .trim()
      .toUpperCase()
      .refine((value) => FILE_TYPES.includes(value), "Unsupported file type"),
  })
  .refine((d) => d.discountPrice === undefined || d.discountPrice < d.price, {
    message: "Discount price must be lower than the regular price",
    path: ["discountPrice"],
  });

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(8),
});

const reviewsSchema = pageSchema.extend({
  productId: z.string().trim().max(40).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

function jsonField(value: unknown, label: string): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    throw new ApiError(400, `${label} must be valid JSON`);
  }
}

// Multipart fields arrive as strings, so arrays are sent as JSON text by the client.
function readProductBody(body: Record<string, unknown> | undefined) {
  const data: Record<string, unknown> = { ...(body ?? {}) };
  data.previewImages = jsonField(data.previewImages, "previewImages");
  data.tags = jsonField(data.tags, "tags");
  if (data.discountPrice === "") delete data.discountPrice;
  return data;
}

export const getOverview: RequestHandler = async (req, res) => {
  res.json(await getSellerOverview(currentUser(req)));
};

export const getMyProducts: RequestHandler = async (req, res) => {
  const { page, limit } = parse(pageSchema, req.query);
  res.json(await listSellerProducts(currentUser(req), page, limit));
};

export const getMyProduct: RequestHandler = async (req, res) => {
  res.json(await getSellerProduct(currentUser(req), String(req.params.id)));
};

export const postProduct: RequestHandler = async (req, res) => {
  try {
    const input = parse(productSchema, readProductBody(req.body));
    res.status(201).json(await createSellerProduct(currentUser(req), input, req.file));
  } finally {
    await discardUpload(req.file);
  }
};

export const patchProduct: RequestHandler = async (req, res) => {
  try {
    const input = parse(productSchema, readProductBody(req.body));
    res.json(await updateSellerProduct(currentUser(req), String(req.params.id), input, req.file));
  } finally {
    await discardUpload(req.file);
  }
};

export const archiveProduct: RequestHandler = async (req, res) => {
  res.json(await archiveSellerProduct(currentUser(req), String(req.params.id)));
};

export const getSales: RequestHandler = async (req, res) => {
  const { page, limit } = parse(pageSchema, req.query);
  const { rows, total, totalPages, page: current, limit: size } = await getSalesPage(currentUser(req), page, limit);
  res.json({ sales: rows, total, page: current, totalPages, limit: size });
};

export const getEarnings: RequestHandler = async (req, res) => {
  const { page, limit } = parse(pageSchema, req.query);
  const { rows, total, totalPages, page: current, limit: size, totals } = await getSalesPage(
    currentUser(req),
    page,
    limit,
  );
  res.json({ totals, history: rows, total, page: current, totalPages, limit: size });
};

export const getReviews: RequestHandler = async (req, res) => {
  const query = parse(reviewsSchema, req.query);
  res.json(await getSellerReviews(currentUser(req), query));
};

export const getProfile: RequestHandler = async (req, res) => {
  res.json(await getSellerProfile(currentUser(req).id));
};