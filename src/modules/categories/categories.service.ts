import { collections } from "../../config/db";

export async function listActiveCategories() {
  const docs = await collections
    .categories()
    .find({ active: { $ne: false } }, { projection: { name: 1 } })
    .sort({ name: 1 })
    .toArray();
  return docs.map((c) => ({ _id: c._id, name: c.name }));
}