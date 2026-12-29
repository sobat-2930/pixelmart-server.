import type { Document, Filter, Sort } from "mongodb";
import { collections } from "../../config/db";
import { ApiError } from "../../utils/ApiError";
import { isValidId, toObjectId } from "../../utils/objectId";
import {
  PRODUCT_CARD_PROJECTION,
  PRODUCT_DETAIL_PROJECTION,
  escapeRegex,
} from "../../utils/product";

export type SortKey = "recent" | "popular" | "price_asc" | "price_desc";

export interface ListParams {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  fileType?: string;
  sort: SortKey;
  page: number;
  limit: number;
}

// "_id" is always the last tie breaker so pages never overlap or skip items.
const SORTS: Record<SortKey, Sort> = {
  recent: { createdAt: -1, _id: -1 },
  popular: { totalSales: -1, rating: -1, _id: -1 },
  price_asc: { finalPrice: 1, _id: 1 },
  price_desc: { finalPrice: -1, _id: 1 },
};

export async function listProducts(params: ListParams) {
  const { search, category, minPrice, maxPrice, rating, fileType, sort, page, limit } = params;

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new ApiError(400, "Minimum price cannot be greater than maximum price");
  }

  const filter: Filter<Document> = { status: "approved" };

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: pattern },
      { description: pattern },
      { tags: pattern },
      { sellerName: pattern },
      { category: pattern },
    ];
  }
  if (category) filter.category = category;
  if (fileType) filter.fileType = fileType.toUpperCase();
  if (rating !== undefined) filter.rating = { $gte: rating };

  if (minPrice !== undefined || maxPrice !== undefined) {
    const range: { $gte?: number; $lte?: number } = {};
    if (minPrice !== undefined) range.$gte = minPrice;
    if (maxPrice !== undefined) range.$lte = maxPrice;
    filter.finalPrice = range;
  }

  const products = collections.products();
  const [items, total] = await Promise.all([
    products
      .find(filter, { projection: PRODUCT_CARD_PROJECTION })
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    products.countDocuments(filter),
  ]);

  return {
    products: items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    limit,
  };
}

export async function listTrending(limit: number) {
  const items = await collections
    .products()
    .find({ status: "approved" }, { projection: PRODUCT_CARD_PROJECTION })
    .sort(SORTS.popular)
    .limit(limit)
    .toArray();
  return { products: items };
}

export async function getProductById(id: string) {
  if (!isValidId(id)) throw new ApiError(404, "Product not found");

  const product = await collections
    .products()
    .findOne({ _id: toObjectId(id), status: "approved" }, { projection: PRODUCT_DETAIL_PROJECTION });

  if (!product) throw new ApiError(404, "Product not found");
  return product;
}

export async function compareProducts(idsParam: string) {
  const ids = Array.from(
    new Set(
      idsParam
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  );

  if (ids.length === 0) throw new ApiError(400, "Provide at least one product id");
  if (ids.length > 3) throw new ApiError(400, "You can compare up to 3 products");
  if (!ids.every(isValidId)) throw new ApiError(400, "One or more product ids are invalid");

  const products = await collections
    .products()
    .find(
      { _id: { $in: ids.map((id) => toObjectId(id)) }, status: "approved" },
      { projection: PRODUCT_DETAIL_PROJECTION },
    )
    .toArray();

  return { products };
}