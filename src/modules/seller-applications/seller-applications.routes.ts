import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import { strictLimiter } from "../../middlewares/rateLimit";
import { getMine, postApplication } from "./seller-applications.controller";

const router = Router();
router.use(verifyToken, verifyBuyer);

router.get("/me", getMine);
router.post("/", strictLimiter(10, 60 * 60 * 1000), postApplication);

export default router;