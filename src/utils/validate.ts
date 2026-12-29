import type { z } from "zod";
import { ApiError } from "./ApiError";

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue.path.join(".");
    throw new ApiError(400, path ? `${path}: ${issue.message}` : issue.message);
  }
  return result.data;
}