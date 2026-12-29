import type { RequestHandler } from "express";
import { currentUser } from "../../middlewares/auth";
import {
  addToWishlist,
  getWishlistIds,
  getWishlistProducts,
  removeFromWishlist,
} from "./wishlist.service";

export const getIds: RequestHandler = async (req, res) => {
  res.json(await getWishlistIds(currentUser(req)));
};

export const getProducts: RequestHandler = async (req, res) => {
  res.json(await getWishlistProducts(currentUser(req)));
};

export const postItem: RequestHandler = async (req, res) => {
  res.status(201).json(await addToWishlist(currentUser(req), String(req.params.productId)));
};

export const deleteItem: RequestHandler = async (req, res) => {
  res.json(await removeFromWishlist(currentUser(req), String(req.params.productId)));
};