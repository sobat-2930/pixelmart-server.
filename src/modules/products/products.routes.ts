import { Router } from "express";
import { getProductReviews } from "../reviews/reviews.controller";
import { getCompare, getProduct, getProducts, getTrending } from "./products.controller";

const router = Router();

router.get("/", getProducts);
router.get("/trending", getTrending);
router.get("/compare", getCompare);
router.get("/:id/reviews", getProductReviews);
router.get("/:id", getProduct);

export default router;