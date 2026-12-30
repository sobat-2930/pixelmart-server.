import "dotenv/config";
import { z } from "zod";

const optionalText = z
  .string()
  .optional()
  .transform((value) => (value && value.trim() ? value.trim() : undefined));

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB: z.string().min(1).default("pixelmart"),
  CLIENT_URL: z.string().min(1, "CLIENT_URL is required"),
  AUTH_URL: z.string().url("AUTH_URL must be a valid URL"),
  STRIPE_SECRET_KEY: optionalText,
  DOWNLOAD_SECRET: optionalText.refine(
    (value) => value === undefined || value.length >= 16,
    "DOWNLOAD_SECRET must be at least 16 characters",
  ),
  AI_API_KEY: optionalText,
  AI_MODEL: optionalText,
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment variables:\n${problems}`);
}

const isProd = parsed.data.NODE_ENV === "production";
const downloadSecret =
  parsed.data.DOWNLOAD_SECRET ?? (isProd ? undefined : "dev-only-download-secret-change-me");

if (!downloadSecret) throw new Error("DOWNLOAD_SECRET is required in production");

const clientOrigins = parsed.data.CLIENT_URL.split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

export const env = {
  ...parsed.data,
   AI_MODEL: parsed.data.AI_MODEL ?? "gemini-3.5-flash-lite",
  DOWNLOAD_SECRET: downloadSecret,
  AUTH_URL: parsed.data.AUTH_URL.replace(/\/$/, ""),
  CLIENT_ORIGINS: clientOrigins,
  CLIENT_URL_PRIMARY: clientOrigins[0],
  isProd,
};