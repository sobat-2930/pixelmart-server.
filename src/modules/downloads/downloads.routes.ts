import { Router } from "express";
import { verifyToken } from "../../middlewares/auth";
import { getDownloadFile, getDownloadLink } from "./downloads.controller";

const router = Router();

router.get("/file/:token", getDownloadFile);
router.get("/:productId", verifyToken, getDownloadLink);

export default router;