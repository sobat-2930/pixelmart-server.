import type { Response } from "express";
import { jwtVerify, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import { collections } from "../../config/db";
import { env } from "../../config/env";
import type { AuthUser } from "../../types";
import { ApiError } from "../../utils/ApiError";
import { isValidId, toObjectId } from "../../utils/objectId";
import { getProductFileBucket } from "../../utils/storage";

const secret = new TextEncoder().encode(env.DOWNLOAD_SECRET);
const AUDIENCE = "pixelmart-download";

async function hasPaidFor(buyerId: ObjectId, productId: ObjectId): Promise<boolean> {
  const order = await collections
    .orders()
    .findOne({ buyerId, paymentStatus: "paid", "items.productId": productId }, { projection: { _id: 1 } });
  return Boolean(order);
}

export async function issueDownloadUrl(user: AuthUser, productIdParam: string, baseUrl: string) {
  const productId = toObjectId(productIdParam, "product id");
  if (!(await hasPaidFor(new ObjectId(user.id), productId))) {
    throw new ApiError(403, "You need to purchase this product before downloading it");
  }

  const token = await new SignJWT({ pid: productIdParam, uid: user.id })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(secret);

  return { url: `${baseUrl}/api/downloads/file/${token}` };
}

const safeName = (name: string) => name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "download";

export async function streamDownload(token: string, res: Response): Promise<void> {
  let pid = "";
  let uid = "";
  try {
    const { payload } = await jwtVerify(token, secret, { audience: AUDIENCE });
    pid = String(payload.pid ?? "");
    uid = String(payload.uid ?? "");
  } catch {
    throw new ApiError(401, "This download link is invalid or has expired. Please request a new one.");
  }
  if (!isValidId(pid) || !isValidId(uid)) throw new ApiError(401, "Invalid download link");

  const productId = new ObjectId(pid);
  const buyerId = new ObjectId(uid);

  const buyer = await collections.users().findOne({ _id: buyerId }, { projection: { status: 1 } });
  if (!buyer || buyer.status === "blocked") throw new ApiError(403, "Downloads are not available for this account");
  if (!(await hasPaidFor(buyerId, productId))) throw new ApiError(403, "Purchase required");

  const product = await collections
    .products()
    .findOne({ _id: productId }, { projection: { name: 1, fileKey: 1, fileType: 1, isDemo: 1 } });
  if (!product) throw new ApiError(404, "This product is no longer available");

  await collections.orders().updateMany(
    { buyerId, paymentStatus: "paid", "items.productId": productId },
    { $set: { "items.$[it].lastAccessedAt": new Date() } },
    { arrayFilters: [{ "it.productId": productId }] },
  );

  const baseName = safeName(String(product.name));

  if (product.isDemo) {
    const body =
      `PixelMart demo file\n\nProduct: ${product.name}\n\n` +
      `This is a placeholder created for the demo catalogue. Products uploaded by real sellers\n` +
      `download their actual private file instead.\n`;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${baseName}-demo.txt"`);
    res.send(body);
    return;
  }

  if (!isValidId(String(product.fileKey))) throw new ApiError(404, "The file for this product is not available.");

  const fileId = new ObjectId(String(product.fileKey));
  const bucket = getProductFileBucket();
  const [file] = await bucket.find({ _id: fileId }).limit(1).toArray();
  if (!file) throw new ApiError(404, "The file for this product is not available.");

  const filename = file.filename || `${baseName}.${String(product.fileType ?? "bin").toLowerCase()}`;
  res.setHeader("Content-Type", "application/octet-stream");
  res.setHeader("Content-Length", String(file.length));
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);

  const stream = bucket.openDownloadStream(fileId);
  stream.on("error", () => {
    if (!res.headersSent) res.status(500).end();
    else res.destroy();
  });
  stream.pipe(res);
}