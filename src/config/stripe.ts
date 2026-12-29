import Stripe from "stripe";
import { ApiError } from "../utils/ApiError";
import { env } from "./env";

let stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new ApiError(503, "Online payments are not configured yet.");
  }
  if (!stripe) stripe = new Stripe(env.STRIPE_SECRET_KEY);
  return stripe;
}