import { ObjectId } from "mongodb";
import { ApiError } from "./ApiError";

const HEX_24 = /^[a-f\d]{24}$/i;

export const isValidId = (value: unknown): value is string =>
  typeof value === "string" && HEX_24.test(value);

export function toObjectId(value: unknown, label = "id"): ObjectId {
  if (!isValidId(value)) throw new ApiError(400, `Invalid ${label}`);
  return new ObjectId(value);
}