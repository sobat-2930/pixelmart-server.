import type { Request, RequestHandler } from "express";
import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { collections } from "../config/db";
import { env } from "../config/env";
import type { AuthUser, Role } from "../types";
import { ApiError } from "../utils/ApiError";
import { isValidId } from "../utils/objectId";

// Better Auth publishes its public signing keys here (jwt plugin).
const jwks = createRemoteJWKSet(new URL(`${env.AUTH_URL}/api/auth/jwks`), {
  timeoutDuration: 10_000,
  cooldownDuration: 30_000,
});

export const verifyToken: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication token is missing");
  }
  const token = header.slice(7).trim();
  if (!token) throw new ApiError(401, "Authentication token is missing");

  let userId = "";
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: env.AUTH_URL,
      audience: env.AUTH_URL,
    });
    userId = String(payload.sub ?? payload.id ?? "");
  } catch (error) {
    if (error instanceof errors.JWTExpired) {
      throw new ApiError(401, "Your session has expired. Please log in again.");
    }
    if (error instanceof errors.JWKSTimeout) {
      throw new ApiError(503, "Authentication service is unreachable. Please try again.");
    }
    if (error instanceof errors.JOSEError) {
      throw new ApiError(401, "Invalid authentication token");
    }
    throw new ApiError(503, "Could not verify your session. Please try again.");
  }

  if (!isValidId(userId)) throw new ApiError(401, "Invalid authentication token");

  // Role and status are always read from the database, never trusted from the token,
  // so a block or role change takes effect immediately.
  const user = await collections
    .users()
    .findOne(
      { _id: new ObjectId(userId) },
      { projection: { name: 1, email: 1, image: 1, role: 1, status: 1 } },
    );

  if (!user) throw new ApiError(401, "Account not found");
  if (user.status === "blocked") {
    throw new ApiError(403, "Your account is blocked. Please contact support.");
  }

  const role: Role = user.role === "admin" || user.role === "seller" ? user.role : "buyer";

  req.user = {
    id: userId,
    email: String(user.email),
    name: String(user.name),
    image: user.image ? String(user.image) : undefined,
    role,
  };
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw new ApiError(401, "Authentication required");
    if (!roles.includes(req.user.role)) {
      throw new ApiError(403, "You do not have permission to perform this action");
    }
    next();
  };

export const verifyAdmin = requireRole("admin");
export const verifySeller = requireRole("seller");
export const verifyBuyer = requireRole("buyer");

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new ApiError(401, "Authentication required");
  return req.user;
}