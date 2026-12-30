import type { RequestHandler } from "express";
import { z } from "zod";
import { currentUser } from "../../middlewares/auth";
import { parse } from "../../utils/validate";
import {
  approveApplication,
  listApplications,
  rejectApplication,
} from "./admin.applications.service";
import { listOrders, listPayments } from "./admin.orders.service";
import { getAdminOverview } from "./admin.overview.service";
import { deleteProduct, listAdminProducts, setProductStatus } from "./admin.products.service";
import { listAdminReviews, removeReview as removeReviewById } from "./admin.reviews.service";
import { changeUserRole, changeUserStatus, listUsers } from "./admin.users.service";

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
const search = z.string().trim().max(80).optional();
const reason = z.string().trim().min(10, "Please write at least 10 characters").max(300);

const usersQuery = pageSchema.extend({
  search,
  role: z.enum(["buyer", "seller", "admin"]).optional(),
  status: z.enum(["active", "blocked"]).optional(),
});
const applicationsQuery = pageSchema.extend({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});
const productsQuery = pageSchema.extend({
  search,
  status: z.enum(["pending", "approved", "rejected", "archived"]).optional(),
});
const ordersQuery = pageSchema.extend({
  search,
  status: z.enum(["completed", "processing", "cancelled"]).optional(),
});
const paymentsQuery = pageSchema.extend({
  search,
  status: z.enum(["paid", "pending", "failed"]).optional(),
});

const roleBody = z.object({ role: z.enum(["buyer", "seller", "admin"]) });
const statusBody = z.object({ status: z.enum(["active", "blocked"]) });
const applicationBody = z
  .object({ action: z.enum(["approve", "reject"]), reason: reason.optional() })
  .refine((d) => d.action !== "reject" || Boolean(d.reason), {
    message: "A rejection reason is required",
    path: ["reason"],
  });
const productStatusBody = z
  .object({ status: z.enum(["approved", "rejected", "archived"]), reason: reason.optional() })
  .refine((d) => d.status !== "rejected" || Boolean(d.reason), {
    message: "A rejection reason is required",
    path: ["reason"],
  });
const reviewBody = z.object({ reason });

export const getOverview: RequestHandler = async (_req, res) => {
  res.json(await getAdminOverview());
};

export const getUsers: RequestHandler = async (req, res) => {
  res.json(await listUsers(parse(usersQuery, req.query)));
};

export const patchUserRole: RequestHandler = async (req, res) => {
  const { role } = parse(roleBody, req.body);
  res.json(await changeUserRole(currentUser(req), String(req.params.id), role));
};

export const patchUserStatus: RequestHandler = async (req, res) => {
  const { status } = parse(statusBody, req.body);
  res.json(await changeUserStatus(currentUser(req), String(req.params.id), status));
};

export const getApplications: RequestHandler = async (req, res) => {
  const { status, page, limit } = parse(applicationsQuery, req.query);
  res.json(await listApplications(status, page, limit));
};

export const patchApplication: RequestHandler = async (req, res) => {
  const body = parse(applicationBody, req.body);
  const id = String(req.params.id);
  res.json(
    body.action === "approve" ? await approveApplication(id) : await rejectApplication(id, body.reason as string),
  );
};

export const getProducts: RequestHandler = async (req, res) => {
  const { search: term, status, page, limit } = parse(productsQuery, req.query);
  res.json(await listAdminProducts(term, status, page, limit));
};

export const patchProductStatus: RequestHandler = async (req, res) => {
  const { status, reason: why } = parse(productStatusBody, req.body);
  res.json(await setProductStatus(String(req.params.id), status, why));
};

export const removeProduct: RequestHandler = async (req, res) => {
  res.json(await deleteProduct(String(req.params.id)));
};

export const getOrders: RequestHandler = async (req, res) => {
  res.json(await listOrders(parse(ordersQuery, req.query)));
};

export const getPayments: RequestHandler = async (req, res) => {
  res.json(await listPayments(parse(paymentsQuery, req.query)));
};

export const getReviews: RequestHandler = async (req, res) => {
  const { page, limit } = parse(pageSchema, req.query);
  res.json(await listAdminReviews(page, limit));
};

export const removeReview: RequestHandler = async (req, res) => {
  const { reason: why } = parse(reviewBody, req.body);
  res.json(await removeReviewById(currentUser(req), String(req.params.id), why));
};