import "./config/dns";
import { app } from "./app";
import { closeDb, connectDb } from "./config/db";
import { env } from "./config/env";

async function main() {
  await connectDb();

  const server = app.listen(env.PORT, () => {
    console.log(`PixelMart API running on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await closeDb();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("Failed to start server:", error instanceof Error ? error.message : error);
  process.exit(1);
});