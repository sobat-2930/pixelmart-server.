import { Router } from "express";
import buyerRouter from "../modules/buyer/buyer.routes";
import categoriesRouter from "../modules/categories/categories.routes";
import checkoutRouter from "../modules/checkout/checkout.routes";
import contactRouter from "../modules/contact/contact.routes";
import couponsRouter, { adminCouponsRouter } from "../modules/coupons/coupons.routes";
import downloadsRouter from "../modules/downloads/downloads.routes";
import productsRouter from "../modules/products/products.routes";
import reviewsRouter from "../modules/reviews/reviews.routes";
import sellersRouter from "../modules/sellers/sellers.routes";
import wishlistRouter from "../modules/wishlist/wishlist.routes";
import sellerRouter from "../modules/sellers/sellers.routes";
import sellerApplicationsRouter from "../modules/seller-applications/seller-applications.routes";

export const apiRouter = Router();

apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/products", productsRouter);
apiRouter.use("/reviews", reviewsRouter);
apiRouter.use("/contact", contactRouter);
apiRouter.use("/buyer", buyerRouter);
apiRouter.use("/wishlist", wishlistRouter);
apiRouter.use("/downloads", downloadsRouter);
apiRouter.use("/coupons", couponsRouter);
apiRouter.use("/admin/coupons", adminCouponsRouter);
apiRouter.use("/", checkoutRouter);
apiRouter.use("/", sellersRouter);
apiRouter.use("/seller", sellerRouter);
apiRouter.use("/seller-applications", sellerApplicationsRouter);