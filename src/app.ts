import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { connectDb } from "./config/db";
import { env } from "./config/env";
import { errorHandler, notFound } from "./middlewares/errorHandler";
import { apiLimiter } from "./middlewares/rateLimit";
import { apiRouter } from "./routes";
import { ApiError } from "./utils/ApiError";

export const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      const allowed =
        !origin ||
        env.CLIENT_ORIGINS.includes(origin) ||
        (!env.isProd && /^http:\/\/localhost:\d+$/.test(origin));
      callback(null, allowed);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(morgan(env.isProd ? "combined" : "dev"));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({ name: "PixelMart API", status: "running" });
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", uptime: Math.round(process.uptime()) });
});

app.use("/api", apiLimiter);

app.use("/api", async (_req, _res, next) => {
  try {
    await connectDb();
  } catch (error) {
    console.error("Database connection failed:", error instanceof Error ? error.message : error);
    throw new ApiError(503, "Database is unavailable. Please try again shortly.");
  }
  next();
});

app.use("/api", apiRouter);

app.use(notFound);
app.use(errorHandler);