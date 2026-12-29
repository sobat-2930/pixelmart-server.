import { Router } from "express";
import { verifySeller, verifyToken } from "../../middlewares/auth";
import { strictLimiter } from "../../middlewares/rateLimit";
import { uploadProductFile } from "../../middlewares/upload";
import {
  archiveProduct,
  getEarnings,
  getMyProduct,
  getMyProducts,
  getOverview,
  getProfile,
  getReviews,
  getSales,
  patchProduct,
  postProduct,
} from "./sellers.controller";

const router = Router();
router.use(verifyToken, verifySeller);

const uploadLimiter = strictLimiter(30, 15 * 60 * 1000);

router.get("/overview", getOverview);

router.get("/products", getMyProducts);
router.post("/products", uploadLimiter, uploadProductFile, postProduct);
router.get("/products/:id", getMyProduct);
router.patch("/products/:id", uploadLimiter, uploadProductFile, patchProduct);
router.delete("/products/:id", archiveProduct);

router.get("/sales", getSales);
router.get("/earnings", getEarnings);
router.get("/reviews", getReviews);
router.get("/profile", getProfile);

export default router;