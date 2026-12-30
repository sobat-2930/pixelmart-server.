import { Router } from "express";
import adminRouter from "../modules/admin/admin.routes";
import aiRouter from "../modules/ai/ai.routes";
import buyerRouter from "../modules/buyer/buyer.routes";
import categoriesRouter from "../modules/categories/categories.routes";
import checkoutRouter from "../modules/checkout/checkout.routes";
import contactRouter from "../modules/contact/contact.routes";
import couponsRouter, { adminCouponsRouter } from "../modules/coupons/coupons.routes";
import downloadsRouter from "../modules/downloads/downloads.routes";
import productsRouter from "../modules/products/products.routes";
import reviewsRouter from "../modules/reviews/reviews.routes";
import sellerApplicationsRouter from "../modules/seller-applications/seller-applications.routes";
import sellerRouter from "../modules/sellers/sellers.routes";
import sellersRouter from "../modules/sellers/sellers.routes";
import wishlistRouter from "../modules/wishlist/wishlist.routes";

export const apiRouter = Router();

// Public routes first, so no guarded router can ever intercept them.
apiRouter.use("/", sellersRouter);
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/products", productsRouter);
apiRouter.use("/reviews", reviewsRouter);
apiRouter.use("/contact", contactRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/downloads", downloadsRouter);

// Role guarded routers, each one only under its own prefix.
apiRouter.use("/buyer", buyerRouter);
apiRouter.use("/wishlist", wishlistRouter);
apiRouter.use("/coupons", couponsRouter);
apiRouter.use("/seller-applications", sellerApplicationsRouter);
apiRouter.use("/seller", sellerRouter);
apiRouter.use("/admin/coupons", adminCouponsRouter);
apiRouter.use("/admin", adminRouter);

// Checkout and payment routes carry their own per-route guards.
apiRouter.use("/", checkoutRouter);