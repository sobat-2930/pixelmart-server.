import { Router } from "express";
import { getFeaturedCreators, getSeller } from "./sellers.controller";

const router = Router();

router.get("/creators/featured", getFeaturedCreators);
router.get("/sellers/:id", getSeller);

export default router;