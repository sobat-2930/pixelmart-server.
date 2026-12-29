import type { RequestHandler } from "express";
import { currentUser } from "../../middlewares/auth";
import { issueDownloadUrl, streamDownload } from "./downloads.service";

export const getDownloadLink: RequestHandler = async (req, res) => {
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  res.json(await issueDownloadUrl(currentUser(req), String(req.params.productId), baseUrl));
};

export const getDownloadFile: RequestHandler = async (req, res) => {
  await streamDownload(String(req.params.token), res);
};