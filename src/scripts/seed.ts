import { closeDb, collections, connectDb } from "../config/db";
import { computeFinalPrice } from "../utils/product";

const CATEGORIES = [
  "Website Templates",
  "UI Kits",
  "Source Code",
  "Graphics",
  "Illustrations",
  "E-books",
  "Presentation Templates",
  "Icons",
];

type Demo = [name: string, category: string, price: number, discount: number | null, fileType: string, size: string, tags: string[]];

const DEMO: Demo[] = [
  ["Nova SaaS Landing Page", "Website Templates", 49, 39, "ZIP", "18.4 MB", ["landing", "saas", "react"]],
  ["Orbit Admin Dashboard", "Website Templates", 69, null, "ZIP", "32.1 MB", ["dashboard", "admin", "next"]],
  ["Pixel Pro UI Kit", "UI Kits", 39, 29, "FIG", "46.8 MB", ["figma", "ui", "design-system"]],
  ["Mobile Banking UI Kit", "UI Kits", 45, null, "FIG", "52.3 MB", ["mobile", "fintech", "figma"]],
  ["MERN Marketplace Starter", "Source Code", 79, 59, "ZIP", "24.7 MB", ["mern", "express", "mongodb"]],
  ["Next.js Blog Engine", "Source Code", 35, null, "ZIP", "9.2 MB", ["next", "blog", "typescript"]],
  ["Gradient Mesh Backgrounds", "Graphics", 19, 14, "PNG", "120 MB", ["gradient", "background", "wallpaper"]],
  ["Isometric Tech Illustrations", "Illustrations", 29, null, "SVG", "14.6 MB", ["isometric", "tech", "vector"]],
  ["Web Design Fundamentals", "E-books", 15, 9, "PDF", "6.3 MB", ["ebook", "beginner", "design"]],
  ["Startup Pitch Deck Pack", "Presentation Templates", 25, null, "PPTX", "28.9 MB", ["pitch", "startup", "slides"]],
  ["Minimal Line Icon Set", "Icons", 17, 12, "SVG", "3.8 MB", ["icons", "line", "minimal"]],
  ["Portfolio Website Kit", "Website Templates", 33, null, "ZIP", "15.5 MB", ["portfolio", "personal", "react"]],
];

async function main() {
  const sellerEmail = process.argv[2];
  await connectDb();

  for (const name of CATEGORIES) {
    await collections
      .categories()
      .updateOne({ name }, { $setOnInsert: { name, active: true, createdAt: new Date() } }, { upsert: true });
  }
  console.log(`Categories ready (${CATEGORIES.length})`);

  if (!sellerEmail) {
    console.log("No seller email given, skipping demo products.");
    console.log("Run: npm run seed -- <registered-user-email>");
    return;
  }

  const seller = await collections.users().findOne({ email: sellerEmail });
  if (!seller) {
    console.log(`No user found with email ${sellerEmail}. Register this account on the website first.`);
    return;
  }

  await collections.users().updateOne({ _id: seller._id }, { $set: { role: "seller", status: "active" } });
  await collections.products().deleteMany({ sellerId: seller._id, isDemo: true });

  const now = Date.now();
  const docs = DEMO.map(([name, category, price, discount, fileType, fileSize, tags], index) => {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const created = new Date(now - index * 36 * 60 * 60 * 1000);
    return {
      name,
      category,
      shortDescription: `${name} is a polished ${category.toLowerCase()} product that helps you ship faster.`,
      description:
        `${name} is a professionally crafted ${category.toLowerCase()} product built for real projects.\n\n` +
        `Everything is clean, well organised and documented so you can customise it quickly. ` +
        `Includes lifetime access to the source files and free updates from the creator.`,
      thumbnail: `https://picsum.photos/seed/${slug}/800/600`,
      previewImages: [1, 2, 3].map((n) => `https://picsum.photos/seed/${slug}-${n}/800/600`),
      price,
      discountPrice: discount ?? undefined,
      finalPrice: computeFinalPrice(price, discount),
      tags,
      fileType,
      fileSize,
      fileKey: `demo/${slug}.${fileType.toLowerCase()}`,
      sellerId: seller._id,
      sellerName: seller.name,
      status: "approved",
      totalSales: 0,
      rating: 0,
      reviewCount: 0,
      isDemo: true,
      createdAt: created,
      updatedAt: created,
    };
  });

  await collections.products().insertMany(docs);
  console.log(`Inserted ${docs.length} demo products for ${seller.name} (${sellerEmail}). This user is now a seller.`);
}

main()
  .catch((error) => console.error("Seed failed:", error instanceof Error ? error.message : error))
  .finally(async () => {
    await closeDb();
  });