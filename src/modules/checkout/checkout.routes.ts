import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import { strictLimiter } from "../../middlewares/rateLimit";
import { postCheckoutSession, postVerifyPayment } from "./checkout.controller";

const router = Router();
const limiter = strictLimiter(40, 15 * 60 * 1000);

router.post("/checkout/session", limiter, verifyToken, verifyBuyer, postCheckoutSession);
router.post("/payments/verify", limiter, verifyToken, verifyBuyer, postVerifyPayment);

export default router;