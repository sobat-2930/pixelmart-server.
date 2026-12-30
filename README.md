<div align="center">

<br />

# Pixel**Mart** API

### The Express backend behind the PixelMart marketplace

A modular Express and MongoDB API that verifies Better Auth sessions, enforces roles on the server, runs Stripe payments and serves private downloads.

<br />

[![Live API](https://img.shields.io/badge/LIVE-API-7c5cff?style=for-the-badge&logo=vercel&logoColor=white)](https://pixelmart-server-z07i.onrender.com)
[![Client Repo](https://img.shields.io/badge/CLIENT-REPOSITORY-c8f535?style=for-the-badge&logo=github&logoColor=black)](https://github.com/sobat-2930/pixelmart-client.)

![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47a248?style=flat-square&logo=mongodb&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635bff?style=flat-square&logo=stripe&logoColor=white)

</div>

---

## Project Name

**PixelMart API** | Server application of the PixelMart Digital Product Marketplace

## Purpose

PixelMart needs a trustworthy backend: one that never believes the browser about who a user is, what a product costs,
or whether a payment happened. This API owns all of that. It verifies identity, checks roles and ownership,
calculates prices, confirms payments with Stripe and produces the analytics behind every dashboard.

## Live URL

**[YOUR_API_URL](https://pixelmart-server-z07i.onrender.com)** (health check: `/api/health`)

---

## Key Features

| | |
|---|---|
| **Role based security** | Reusable `verifyToken`, `verifyAdmin`, `verifySeller` and `verifyBuyer` middleware with ownership checks |
| **Catalog** | Server-side search, category, price, rating and file type filters, four sort options and pagination that work together |
| **Payments** | Stripe Checkout created and verified on the server, prices and coupons never trusted from the client |
| **Private files** | Product files live in MongoDB GridFS and are served through short-lived signed links to verified buyers only |
| **Analytics** | MongoDB aggregation pipelines for buyer, seller and admin dashboards |
| **Performance** | Indexes on every frequently queried field |
| **AI recommendations** | Product suggestions through an AI API, key kept in backend environment variables |
| **Moderation** | Product approval and rejection with reasons, seller applications, review removal, user blocking with last admin protection |
| **Extras** | Wishlist, product comparison and a coupon system with expiry, usage limits and server-side validation |

## Authentication: how Better Auth is verified here

1. The client signs in through Better Auth, which stores users in MongoDB, then requests a short-lived JWT from its `jwt` plugin.
2. Every protected request sends `Authorization: Bearer <token>`.
3. `verifyToken` checks the signature against Better Auth's public keys at `/api/auth/jwks` (`jose` remote JWKS), along with issuer and audience.
4. Missing or invalid tokens get `401`, expired tokens get `401` with an expiry message, and an unreachable auth service gets `503`.
5. The user id comes only from the verified token. The role and blocked status are then read from the database, so a block or role change applies immediately and a client can never send its own role.
6. Role middleware guards each route group, and services re-check resource ownership such as `sellerId`.

---

## npm Packages

| Package | Purpose |
|---|---|
| `express` | HTTP server |
| `cors`, `helmet`, `morgan`, `express-rate-limit` | Security, logging and rate limiting |
| `mongodb` | Database driver and GridFS file storage |
| `jose` | JWT verification with remote JWKS and signed download links |
| `zod` | Request and environment validation |
| `stripe` | Payments |
| `multer` | Multipart product file upload |
| `dotenv` | Environment variables |
| `typescript`, `tsx` | TypeScript build and development |

---

<div align="center">

Built with care by **SOBAT BINTE MANNAN**

</div>