import os from "node:os";
import type { RequestHandler } from "express";
import multer from "multer";
import { MAX_FILE_BYTES } from "../config/constants";
import { ApiError } from "../utils/ApiError";

const upload = multer({
  storage: multer.diskStorage({ destination: os.tmpdir() }),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 20, fieldSize: 1_000_000 },
}).single("productFile");

export const uploadProductFile: RequestHandler = (req, res, next) => {
  upload(req, res, (error: unknown) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return next(new ApiError(413, "The product file must be smaller than 100 MB"));
      }
      return next(new ApiError(400, `Upload failed: ${error.message}`));
    }
    next(error);
  });
};