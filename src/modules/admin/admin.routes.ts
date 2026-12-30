import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middlewares/auth";
import {
  getApplications,
  getOrders,
  getOverview,
  getPayments,
  getProducts,
  getReviews,
  getUsers,
  patchApplication,
  patchProductStatus,
  patchUserRole,
  patchUserStatus,
  removeProduct,
  removeReview,
} from "./admin.controller";

const router = Router();
router.use(verifyToken, verifyAdmin);

router.get("/overview", getOverview);

router.get("/users", getUsers);
router.patch("/users/:id/role", patchUserRole);
router.patch("/users/:id/status", patchUserStatus);

router.get("/seller-applications", getApplications);
router.patch("/seller-applications/:id", patchApplication);

router.get("/products", getProducts);
router.patch("/products/:id/status", patchProductStatus);
router.delete("/products/:id", removeProduct);

router.get("/orders", getOrders);
router.get("/payments", getPayments);

router.get("/reviews", getReviews);
router.delete("/reviews/:id", removeReview);

export default router;