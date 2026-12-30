import { Router } from "express";
import { strictLimiter } from "../../middlewares/rateLimit";
import { postRecommend } from "./ai.controller";

const router = Router();
router.post("/recommend", strictLimiter(15, 10 * 60 * 1000), postRecommend);

export default router;