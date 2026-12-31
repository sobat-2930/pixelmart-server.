
import { closeDb, connectDb, collections, getDb } from "../config/db";

async function main() {
  const [email, newPassword] = process.argv.slice(2);

  if (!email || !newPassword) {
    console.log("Usage: npm run reset-password -- <email> <new-password>");
    return;
  }

  await connectDb();
  const { hashPassword } = await import("better-auth/crypto");

  const user = await collections.users().findOne({ email });
  if (!user) {
    console.log(`No user found with email ${email}`);
    return;
  }

  const hash = await hashPassword(newPassword);
  const result = await getDb()
    .collection("account")
    .updateOne(
      { userId: { $in: [user._id, user._id.toString()] }, providerId: "credential" },
      { $set: { password: hash, updatedAt: new Date() } },
    );

  console.log(
    result.matchedCount
      ? `Password updated for ${email}`
      : "No email and password account found for this user.",
  );
}

main()
  .catch((error) => console.error("Failed:", error instanceof Error ? error.message : error))
  .finally(async () => {
    await closeDb();
  });