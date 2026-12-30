<div align="center">

# PixelMart API

### The Express backend behind the PixelMart digital product marketplace

[![Live API](https://img.shields.io/badge/LIVE-API-7c5cff?style=for-the-badge)](YOUR_API_URL)
[![Client Repo](https://img.shields.io/badge/CLIENT-REPOSITORY-c8f535?style=for-the-badge&logo=github&logoColor=black)](YOUR_CLIENT_REPO_URL)

**Live URL:** [YOUR_API_URL](YOUR_API_URL)

</div>

---

## Purpose

A modular Express and MongoDB API that powers PixelMart. It verifies Better Auth sessions, enforces role and
ownership rules on the server, runs Stripe payments, serves private downloads and produces dashboard analytics.

## Key Features

- **Role based security:** reusable `verifyToken`, `verifyAdmin`, `verifySeller` and `verifyBuyer` middleware
- **Catalog:** server side search, category, price, rating and file type filters, four sort options, pagination
- **Payments:** Stripe Checkout created and verified on the server, prices never trusted from the client
- **Private files:** product files live in MongoDB GridFS and are served through short lived signed links
- **Analytics:** MongoDB aggregation pipelines for buyer, seller and admin dashboards
- **Performance:** indexes on every frequently queried field
- **AI:** product recommendations through an AI API, key kept in backend environment variables
- **Extras:** wishlist, product comparison and a coupon system with server side validation

## Authentication: how Better Auth is verified here

1. The client signs in through Better Auth (stores users in MongoDB) and asks its `jwt` plugin for a short lived token.
2. Every protected request sends `Authorization: Bearer <token>`.
3. `verifyToken` checks the signature against Better Auth's public keys at `/api/auth/jwks` (`jose` remote JWKS),
   and checks issuer and audience.
4. Missing, malformed or invalid tokens get `401`, expired tokens get `401` with an expiry message, and an
   unreachable auth service gets `503`.
5. The user id comes only from the verified token. The role and blocked status are then read from the database,
   so a block or role change applies immediately and a client can never send its own role or user id.
6. Role middleware guards each route group, and services re-check resource ownership (for example `sellerId`).

## npm Packages

| Package | Purpose |
|---|---|
| `express` | HTTP server |
| `cors`, `helmet`, `morgan`, `express-rate-limit` | Security, logging, rate limiting |
| `mongodb` | Database driver, GridFS file storage |
| `jose` | JWT verification with remote JWKS and signed download links |
| `zod` | Request and environment validation |
| `stripe` | Payments |
| `multer` | Multipart product file upload |
| `dotenv` | Environment variables |
| `typescript`, `tsx` | TypeScript build and development |

## Getting Started

```bash
npm install
cp .env.example .env
npm run dev
```

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Development server with reload |
| `npm run build`, `npm start` | Production build and start |
| `npm run seed -- <seller-email>` | Create categories and demo products |
| `npm run set-role -- <email> <role>` | Set a user role, used to create the first admin |

## Folder Structure

```
src/
  config/       env, database, indexes, Stripe
  middlewares/  auth, upload, rate limit, errors
  modules/      auth guarded feature modules (admin, seller, buyer, products, checkout, ...)
  routes/       API router
  utils/        helpers
```