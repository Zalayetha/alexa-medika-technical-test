import type { Database } from "@alexa-medika/db";
import {
  createUserInputSchema,
  updateUserInputSchema,
  usersListQuerySchema,
} from "@alexa-medika/shared";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { jsonError } from "../auth/errors";
import { type AuthEnv, createRequireAuth, requirePermission } from "../auth/middleware";
import { findUserById } from "../auth/session";
import { EmailAlreadyExistsError, createUser } from "./create";
import { deleteUser } from "./delete";
import { getUsersList } from "./list";
import { updateUser } from "./update";

const uuidParamSchema = z.string().uuid("Invalid user ID");

function respondValidationError(
  c: Context,
  issues: ReadonlyArray<{ path: (string | number)[]; message: string }>,
  fallbackMessage: string,
) {
  const details = issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
  return jsonError(c, 400, "VALIDATION_ERROR", details[0]?.message ?? fallbackMessage, details);
}

export function createUsersRoutes(db: Database, jwtSecret: string) {
  const usersRoutes = new Hono<AuthEnv>();
  const requireAuth = createRequireAuth(db, jwtSecret);

  usersRoutes.use("*", requireAuth, requirePermission("canManageUsers"));

  usersRoutes.get("/", async (c) => {
    const parsed = usersListQuerySchema.safeParse(c.req.query());
    if (!parsed.success) {
      return respondValidationError(c, parsed.error.issues, "Invalid query parameters");
    }

    const result = await getUsersList(db, parsed.data);
    return c.json(result, 200);
  });

  usersRoutes.get("/:id", async (c) => {
    const parsedId = uuidParamSchema.safeParse(c.req.param("id"));
    if (!parsedId.success) {
      return respondValidationError(c, parsedId.error.issues, "Invalid user ID");
    }

    const user = await findUserById(db, parsedId.data);
    if (!user) {
      return jsonError(c, 404, "USER_NOT_FOUND", "User not found");
    }

    return c.json({ user }, 200);
  });

  usersRoutes.post("/", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return jsonError(c, 400, "VALIDATION_ERROR", "Invalid JSON request body");
    }

    const parsed = createUserInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return respondValidationError(c, parsed.error.issues, "Invalid request body");
    }

    try {
      const user = await createUser(db, parsed.data);
      return c.json({ user }, 201);
    } catch (error) {
      if (error instanceof EmailAlreadyExistsError) {
        return jsonError(c, 409, "EMAIL_ALREADY_EXISTS", error.message);
      }
      throw error;
    }
  });

  usersRoutes.patch("/:id", async (c) => {
    const parsedId = uuidParamSchema.safeParse(c.req.param("id"));
    if (!parsedId.success) {
      return respondValidationError(c, parsedId.error.issues, "Invalid user ID");
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return jsonError(c, 400, "VALIDATION_ERROR", "Invalid JSON request body");
    }

    const parsed = updateUserInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return respondValidationError(c, parsed.error.issues, "Invalid request body");
    }

    const currentUser = c.get("user");
    if (parsedId.data === currentUser.id && parsed.data.permissions?.canManageUsers === false) {
      return jsonError(
        c,
        400,
        "SELF_PERMISSION_REVOKE_FORBIDDEN",
        "You cannot revoke your own user management permission",
      );
    }

    try {
      const user = await updateUser(db, parsedId.data, parsed.data);
      if (!user) {
        return jsonError(c, 404, "USER_NOT_FOUND", "User not found");
      }
      return c.json({ user }, 200);
    } catch (error) {
      if (error instanceof EmailAlreadyExistsError) {
        return jsonError(c, 409, "EMAIL_ALREADY_EXISTS", error.message);
      }
      throw error;
    }
  });

  usersRoutes.delete("/:id", async (c) => {
    const parsedId = uuidParamSchema.safeParse(c.req.param("id"));
    if (!parsedId.success) {
      return respondValidationError(c, parsedId.error.issues, "Invalid user ID");
    }

    const currentUser = c.get("user");
    if (parsedId.data === currentUser.id) {
      return jsonError(c, 400, "SELF_DELETE_FORBIDDEN", "You cannot delete your own account");
    }

    const deleted = await deleteUser(db, parsedId.data);
    if (!deleted) {
      return jsonError(c, 404, "USER_NOT_FOUND", "User not found");
    }

    return c.body(null, 204);
  });

  return usersRoutes;
}
