import { createReadStream } from "node:fs";
import { unlink } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { ObjectId } from "mongodb";
import { isValidId } from "./objectId";
import { getProductFileBucket } from "./storage";

export function fileExtension(filename: string): string {
  const index = filename.lastIndexOf(".");
  return index === -1 ? "" : filename.slice(index + 1).toLowerCase();
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Uploaded files first land in the OS temp folder, so large files never sit in memory.
export async function discardUpload(file?: Express.Multer.File): Promise<void> {
  if (file) await unlink(file.path).catch(() => undefined);
}

export async function saveProductFile(file: Express.Multer.File, sellerId: string): Promise<ObjectId> {
  const upload = getProductFileBucket().openUploadStream(file.originalname, {
    metadata: { sellerId, size: file.size },
  });
  await pipeline(createReadStream(file.path), upload);
  return upload.id as ObjectId;
}

export async function removeProductFile(fileKey: unknown): Promise<void> {
  if (typeof fileKey !== "string" || !isValidId(fileKey)) return;
  try {
    await getProductFileBucket().delete(new ObjectId(fileKey));
  } catch {
    // the file is already gone, nothing to clean up
  }
}