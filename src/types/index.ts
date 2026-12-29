export type Role = "admin" | "seller" | "buyer";
import type { ObjectId } from "mongodb";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  image?: string;
  role: Role;
}
export interface OrderItemDoc {
  productId: ObjectId;
  sellerId: ObjectId;
  sellerName: string;
  name: string;
  thumbnail: string;
  listPrice: number;
  price: number;
  paidAmount: number;
  lastAccessedAt?: Date;
}