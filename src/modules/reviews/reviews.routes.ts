import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import {
  getLatestReviews,
  getReviewEligibility,
  patchReview,
  postReview,
  removeReview,
} from "./reviews.controller";

const router = Router();

router.get("/latest", getLatestReviews);

router.get("/eligibility/:productId", verifyToken, verifyBuyer, getReviewEligibility);
router.post("/", verifyToken, verifyBuyer, postReview);
router.patch("/:id", verifyToken, verifyBuyer, patchReview);
router.delete("/:id", verifyToken, verifyBuyer, removeReview);

export default router;