import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import { deleteItem, getIds, getProducts, postItem } from "./wishlist.controller";

const router = Router();
router.use(verifyToken, verifyBuyer);

router.get("/ids", getIds);
router.get("/", getProducts);
router.post("/:productId", postItem);
router.delete("/:productId", deleteItem);

export default router;