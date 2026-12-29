import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import { getOrders, getOverview, getReviews } from "./buyer.controller";

const router = Router();
router.use(verifyToken, verifyBuyer);

router.get("/overview", getOverview);
router.get("/orders", getOrders);
router.get("/reviews", getReviews);

export default router;