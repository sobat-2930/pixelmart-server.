import { closeDb, collections, connectDb } from "../config/db";

const ROLES = ["buyer", "seller", "admin"];

async function main() {
  const [email, role] = process.argv.slice(2);
  await connectDb();

  if (!email || !ROLES.includes(role)) {
    console.log("Usage: npm run set-role -- <email> <buyer|seller|admin>");
    const users = await collections.users().find({}, { projection: { email: 1, role: 1 } }).toArray();
    users.forEach((u) => console.log(`  ${u.email}  ->  ${u.role ?? "buyer"}`));
    return;
  }

  const result = await collections.users().updateOne({ email }, { $set: { role, status: "active" } });
  console.log(result.matchedCount ? `${email} is now ${role}` : `No user found with email ${email}`);
}

main()
  .catch((error) => console.error("Failed:", error instanceof Error ? error.message : error))
  .finally(async () => {
    await closeDb();
  });