import type { ErrorRequestHandler, RequestHandler } from "express";
import { MongoServerError } from "mongodb";
import { ApiError } from "../utils/ApiError";

export const notFound: RequestHandler = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ApiError) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  if (err instanceof MongoServerError && err.code === 11000) {
    res.status(409).json({ message: "This record already exists" });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ message: "Request body contains invalid JSON" });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({ message: "Request body is too large" });
    return;
  }

  console.error(err);
  res.status(500).json({ message: "Something went wrong on our side. Please try again." });
};