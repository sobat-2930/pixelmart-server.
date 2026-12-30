import type { Document, Filter } from "mongodb";
import { collections } from "../../config/db";
import { ApiError } from "../../utils/ApiError";
import { removeProductFile } from "../../utils/files";
import { updateDoc } from "../../utils/mongo";
import { toObjectId } from "../../utils/objectId";
import { pageMeta } from "../../utils/pagination";
import { escapeRegex } from "../../utils/product";

// The private file key never leaves the server.
const HIDDEN_FIELDS = { fileKey: 0, finalPrice: 0, isDemo: 0 };

export async function listAdminProducts(
  search: string | undefined,
  status: string | undefined,
  page: number,
  limit: number,
) {
  const filter: Filter<Document> = {};
  if (status) filter.status = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: pattern }, { sellerName: pattern }];
  }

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

  return { products: items, ...pageMeta(total, page, limit) };
}

export async function setProductStatus(
  idParam: string,
  status: "approved" | "rejected" | "archived",
  reason?: string,
) {
  const id = toObjectId(idParam, "product id");
  const product = await collections.products().findOne({ _id: id }, { projection: { status: 1 } });
  if (!product) throw new ApiError(404, "Product not found");
  if (product.status === status) throw new ApiError(409, `This product is already ${status}`);

  const set: Document = { status, updatedAt: new Date() };
  if (status === "rejected") set.rejectionReason = reason;

  await collections
    .products()
    .updateOne(
      { _id: id },
      updateDoc({ $set: set, ...(status === "rejected" ? {} : { $unset: { rejectionReason: "" } }) }),
    );

  return { message: `Product ${status}` };
}

export async function deleteProduct(idParam: string) {
  const id = toObjectId(idParam, "product id");
  const product = await collections.products().findOne({ _id: id }, { projection: { fileKey: 1 } });
  if (!product) throw new ApiError(404, "Product not found");

  await collections.products().deleteOne({ _id: id });
  await collections.reviews().deleteMany({ productId: id });
  await collections.users().updateMany({ wishlist: id }, updateDoc({ $pull: { wishlist: id } }));
  await removeProductFile(product.fileKey);

  return { message: "Product deleted" };
}