import type { Document, Filter } from "mongodb";
import { collections } from "../../config/db";
import type { AuthUser, Role } from "../../types";
import { ApiError } from "../../utils/ApiError";
import { toObjectId } from "../../utils/objectId";
import { pageMeta } from "../../utils/pagination";
import { escapeRegex } from "../../utils/product";

interface UserQuery {
  search?: string;
  role?: Role;
  status?: "active" | "blocked";
  page: number;
  limit: number;
}

const USER_FIELDS = { name: 1, email: 1, image: 1, phone: 1, bio: 1, role: 1, status: 1, createdAt: 1 };
const activeAdmins = { role: "admin", status: { $ne: "blocked" } };

const countActiveAdmins = () => collections.users().countDocuments(activeAdmins);

export async function listUsers(query: UserQuery) {
  const { search, role, status, page, limit } = query;
  const filter: Filter<Document> = {};

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }
  if (role === "buyer") filter.role = { $in: ["buyer", null] };
  else if (role) filter.role = role;
  if (status === "blocked") filter.status = "blocked";
  else if (status === "active") filter.status = { $ne: "blocked" };

  const users = collections.users();
  const [items, total, adminCount] = await Promise.all([
    users
      .find(filter, { projection: USER_FIELDS })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    users.countDocuments(filter),
    countActiveAdmins(),
  ]);

  // The only active admin is flagged so the UI (and the API) can protect it.
  let soleAdminId: string | null = null;
  if (adminCount === 1) {
    const sole = await users.findOne(activeAdmins, { projection: { _id: 1 } });
    soleAdminId = sole ? String(sole._id) : null;
  }

  return {
    users: items.map((u) => ({
      ...u,
      role: u.role ?? "buyer",
      status: u.status ?? "active",
      isProtected: String(u._id) === soleAdminId,
    })),
    ...pageMeta(total, page, limit),
  };
}

export async function changeUserRole(admin: AuthUser, idParam: string, role: Role) {
  const id = toObjectId(idParam, "user id");
  if (String(id) === admin.id) throw new ApiError(400, "You cannot change your own role");

  const target = await collections.users().findOne({ _id: id }, { projection: { role: 1, status: 1 } });
  if (!target) throw new ApiError(404, "User not found");

  const current = (target.role as Role | undefined) ?? "buyer";
  if (current === role) return { message: `Role is already ${role}` };

  if (current === "admin" && target.status !== "blocked" && (await countActiveAdmins()) <= 1) {
    throw new ApiError(409, "The only active admin cannot be demoted");
  }

  await collections.users().updateOne({ _id: id }, { $set: { role } });
  return { message: `Role changed to ${role}` };
}

export async function changeUserStatus(admin: AuthUser, idParam: string, status: "active" | "blocked") {
  const id = toObjectId(idParam, "user id");
  if (String(id) === admin.id) throw new ApiError(400, "You cannot block your own account");

  const target = await collections.users().findOne({ _id: id }, { projection: { role: 1, status: 1 } });
  if (!target) throw new ApiError(404, "User not found");

  if (
    status === "blocked" &&
    target.role === "admin" &&
    target.status !== "blocked" &&
    (await countActiveAdmins()) <= 1
  ) {
    throw new ApiError(409, "The only active admin cannot be blocked");
  }

  await collections.users().updateOne({ _id: id }, { $set: { status } });
  return { message: status === "blocked" ? "User blocked" : "User unblocked" };
}