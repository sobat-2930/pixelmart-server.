import { ObjectId, type Document } from "mongodb";
import { collections } from "../../config/db";
import type { AuthUser } from "../../types";
import { ApiError } from "../../utils/ApiError";
import { fileExtension, formatBytes, removeProductFile, saveProductFile } from "../../utils/files";
import { updateDoc } from "../../utils/mongo";
import { toObjectId } from "../../utils/objectId";
import { computeFinalPrice } from "../../utils/product";

export interface ProductInput {
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  thumbnail: string;
  previewImages: string[];
  price: number;
  discountPrice?: number;
  tags: string[];
  fileType: string;
}

// The private file key and internal fields are never sent to the browser.
const HIDDEN_FIELDS = { fileKey: 0, finalPrice: 0, isDemo: 0 };

async function assertActiveCategory(name: string) {
  const found = await collections
    .categories()
    .findOne({ name, active: { $ne: false } }, { projection: { _id: 1 } });
  if (!found) throw new ApiError(400, "Select a valid category");
}

function assertFileMatchesType(file: Express.Multer.File, fileType: string) {
  const ext = fileExtension(file.originalname);
  if (ext !== fileType.toLowerCase()) {
    throw new ApiError(400, `The selected file is .${ext || "unknown"}, but the file type is ${fileType}`);
  }
}

export async function listSellerProducts(user: AuthUser, page: number, limit: number) {
  const filter = { sellerId: new ObjectId(user.id) };
  const products = collections.products();

  const [items, total] = await Promise.all([
    products
      .find(filter, { projection: HIDDEN_FIELDS })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    products.countDocuments(filter),
  ]);

  return { products: items, total, page, totalPages: Math.max(1, Math.ceil(total / limit)), limit };
}

export async function getSellerProduct(user: AuthUser, idParam: string) {
  const product = await collections
    .products()
    .findOne({ _id: toObjectId(idParam, "product id"), sellerId: new ObjectId(user.id) }, { projection: HIDDEN_FIELDS });
  if (!product) throw new ApiError(404, "Product not found");
  return { product };
}

export async function createSellerProduct(user: AuthUser, input: ProductInput, file?: Express.Multer.File) {
  if (!file) throw new ApiError(400, "Upload the digital product file");

  await assertActiveCategory(input.category);
  assertFileMatchesType(file, input.fileType);

  const fileId = await saveProductFile(file, user.id);
  const now = new Date();

  try {
    const { insertedId } = await collections.products().insertOne({
      name: input.name,
      category: input.category,
      shortDescription: input.shortDescription,
      description: input.description,
      thumbnail: input.thumbnail,
      previewImages: input.previewImages,
      price: input.price,
      ...(input.discountPrice !== undefined ? { discountPrice: input.discountPrice } : {}),
      finalPrice: computeFinalPrice(input.price, input.discountPrice),
      tags: Array.from(new Set(input.tags)),
      fileType: input.fileType,
      fileSize: formatBytes(file.size),
      fileKey: String(fileId),
      sellerId: new ObjectId(user.id),
      sellerName: user.name,
      status: "pending",
      totalSales: 0,
      rating: 0,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    return { message: "Product submitted for admin approval", productId: insertedId };
  } catch (error) {
    await removeProductFile(String(fileId));
    throw error;
  }
}

const IMPORTANT_FIELDS = ["name", "category", "shortDescription", "description", "thumbnail", "fileType"] as const;

export async function updateSellerProduct(
  user: AuthUser,
  idParam: string,
  input: ProductInput,
  file?: Express.Multer.File,
) {
  const productId = toObjectId(idParam, "product id");
  const existing = await collections.products().findOne({ _id: productId, sellerId: new ObjectId(user.id) });

  if (!existing) throw new ApiError(404, "Product not found");
  if (existing.status === "archived") throw new ApiError(409, "Archived products cannot be edited");

  if (input.category !== existing.category) await assertActiveCategory(input.category);

  if (file) assertFileMatchesType(file, input.fileType);
  else if (input.fileType !== existing.fileType) {
    throw new ApiError(400, "Upload a new file to change the file type");
  }

  const importantChanged =
    IMPORTANT_FIELDS.some((key) => existing[key] !== input[key]) ||
    JSON.stringify(existing.previewImages ?? []) !== JSON.stringify(input.previewImages) ||
    Boolean(file);

  // Price and tag edits are minor. Anything buyers rely on goes back to the admin.
  const resubmit = importantChanged && (existing.status === "approved" || existing.status === "rejected");

  const set: Document = {
    name: input.name,
    category: input.category,
    shortDescription: input.shortDescription,
    description: input.description,
    thumbnail: input.thumbnail,
    previewImages: input.previewImages,
    price: input.price,
    finalPrice: computeFinalPrice(input.price, input.discountPrice),
    tags: Array.from(new Set(input.tags)),
    fileType: input.fileType,
    updatedAt: new Date(),
  };
  const unset: Document = {};

  if (input.discountPrice !== undefined) set.discountPrice = input.discountPrice;
  else unset.discountPrice = "";

  if (resubmit) {
    set.status = "pending";
    unset.rejectionReason = "";
  }

  let newFileId: ObjectId | null = null;
  if (file) {
    newFileId = await saveProductFile(file, user.id);
    set.fileKey = String(newFileId);
    set.fileSize = formatBytes(file.size);
    unset.isDemo = "";
  }

  try {
    await collections
      .products()
      .updateOne(
        { _id: productId },
        updateDoc({ $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) }),
      );
  } catch (error) {
    if (newFileId) await removeProductFile(String(newFileId));
    throw error;
  }

  if (newFileId) await removeProductFile(existing.fileKey);

  return {
    message: resubmit ? "Product updated and sent for re-approval" : "Product updated",
    status: resubmit ? "pending" : existing.status,
  };
}

export async function archiveSellerProduct(user: AuthUser, idParam: string) {
  const result = await collections
    .products()
    .updateOne(
      { _id: toObjectId(idParam, "product id"), sellerId: new ObjectId(user.id) },
      { $set: { status: "archived", updatedAt: new Date() } },
    );
  if (result.matchedCount === 0) throw new ApiError(404, "Product not found");
  return { message: "Product archived" };
}