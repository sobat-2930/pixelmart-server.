import { GridFSBucket } from "mongodb";
import { getDb } from "../config/db";

export const getProductFileBucket = (): GridFSBucket =>
  new GridFSBucket(getDb(), { bucketName: "productFiles" });