import { Router } from "express";
import { verifyAdmin, verifyBuyer, verifyToken } from "../../middlewares/auth";
import { strictLimiter } from "../../middlewares/rateLimit";
import {
  getAdminCoupons,
  patchAdminCoupon,
  postAdminCoupon,
  postValidateCoupon,
  removeAdminCoupon,
} from "./coupons.controller";

const couponsRouter = Router();
couponsRouter.post(
  "/validate",
  strictLimiter(60, 15 * 60 * 1000),
  verifyToken,
  verifyBuyer,
  postValidateCoupon,
);

export const adminCouponsRouter = Router();
adminCouponsRouter.use(verifyToken, verifyAdmin);
adminCouponsRouter.get("/", getAdminCoupons);
adminCouponsRouter.post("/", postAdminCoupon);
adminCouponsRouter.patch("/:id", patchAdminCoupon);
adminCouponsRouter.delete("/:id", removeAdminCoupon);

export default couponsRouter;