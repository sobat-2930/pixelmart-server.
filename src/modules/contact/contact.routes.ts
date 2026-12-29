import { Router } from "express";
import { strictLimiter } from "../../middlewares/rateLimit";
import { postContact } from "./contact.controller";

const router = Router();
router.post("/", strictLimiter(10, 60 * 60 * 1000), postContact);

export default router;