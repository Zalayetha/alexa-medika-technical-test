import type { Database } from "@alexa-medika/db";
import type { Permissions, UserSummary } from "@alexa-medika/shared";
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { jsonError } from "./errors";
import { SESSION_COOKIE_NAME, findUserById, verifySessionToken } from "./session";

export type PermissionKey = keyof Permissions;

export interface AuthEnv {
  Variables: {
    user: UserSummary;
  };
}

export function createRequireAuth(db: Database, jwtSecret: string) {
  return createMiddleware<AuthEnv>(async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    if (!token) {
      return jsonError(c, 401, "UNAUTHORIZED", "Unauthorized");
    }

    const userId = await verifySessionToken(token, jwtSecret);
    if (!userId) {
      return jsonError(c, 401, "UNAUTHORIZED", "Unauthorized");
    }

    const user = await findUserById(db, userId);
    if (!user) {
      return jsonError(c, 401, "UNAUTHORIZED", "Unauthorized");
    }

    c.set("user", user);
    await next();
  });
}

export function requirePermission(permission: PermissionKey) {
  return createMiddleware<AuthEnv>(async (c, next) => {
    const user = c.get("user");
    if (!user?.permissions[permission]) {
      return jsonError(c, 403, "FORBIDDEN", "Forbidden");
    }

    await next();
  });
}
