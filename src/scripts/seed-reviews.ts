import { ObjectId } from "mongodb";
import { closeDb, collections, connectDb } from "../config/db";
import { recalcProductRating } from "../modules/reviews/reviews.service";

const SAMPLES: [name: string, rating: number, comment: string][] = [
  ["Ayesha Rahman", 5, "Clean files and well organised layers. I had the landing page customised and live in one afternoon."],
  ["Tanvir Hossain", 5, "Great value for the price. The documentation made setup very easy and the design looks premium."],
  ["Nusrat Jahan", 4, "Very polished kit with consistent components. A few more variants would make it perfect."],
  ["Rafiq Ahmed", 5, "Exactly what I needed for my client project. Download was instant and everything worked first try."],
  ["Mim Akter", 4, "Looks professional and loads fast. Support from the creator was quick and friendly."],
  ["Sabbir Khan", 5, "The source code is tidy and easy to extend. Saved me days of work."],
];

async function main() {
  await connectDb();

  const products = await collections
    .products()
    .find({ status: "approved", isDemo: true })
    .sort({ createdAt: -1, _id: -1 })
    .limit(SAMPLES.length)
    .toArray();

  if (products.length === 0) {
    console.log("No demo products found. Run: npm run seed -- <seller-email>");
    return;
  }

  const old = await collections.reviews().find({ isDemo: true }, { projection: { productId: 1 } }).toArray();
  await collections.reviews().deleteMany({ isDemo: true });

  const now = Date.now();
  const docs = SAMPLES.slice(0, products.length).map(([name, rating, comment], i) => {
    const at = new Date(now - i * 6 * 60 * 60 * 1000);
    return {
      productId: products[i]._id,
      buyerId: new ObjectId(),
      reviewerName: name,
      reviewerImage: `https://i.pravatar.cc/100?u=${encodeURIComponent(name)}`,
      productName: products[i].name,
      rating,
      comment,
      isDemo: true,
      createdAt: at,
      updatedAt: at,
    };
  });
  await collections.reviews().insertMany(docs);

  const touched = new Set([...old.map((o) => String(o.productId)), ...docs.map((d) => String(d.productId))]);
  for (const id of touched) await recalcProductRating(new ObjectId(id));

  console.log(`Inserted ${docs.length} sample reviews and updated product ratings.`);
}

main()
  .catch((error) => console.error("Seed failed:", error instanceof Error ? error.message : error))
  .finally(async () => {
    await closeDb();
  });