import type { Database } from "@alexa-medika/db";
import { loginInputSchema } from "@alexa-medika/shared";
import argon2 from "argon2";
import { Hono } from "hono";
import { jsonError } from "./errors";
import { type AuthEnv, createRequireAuth } from "./middleware";
import {
  type SessionConfig,
  clearSessionCookie,
  findUserByEmailWithHash,
  setSessionCookie,
  signSessionToken,
} from "./session";

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

export function createAuthRoutes(db: Database, sessionConfig: SessionConfig) {
  const auth = new Hono<AuthEnv>();
  const requireAuth = createRequireAuth(db, sessionConfig.jwtSecret);

  auth.post("/login", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return jsonError(c, 400, "VALIDATION_ERROR", "Invalid JSON request body");
    }

    const parsed = loginInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }));
      return jsonError(
        c,
        400,
        "VALIDATION_ERROR",
        details[0]?.message ?? "Invalid request body",
        details,
      );
    }

    const record = await findUserByEmailWithHash(db, parsed.data.email);
    if (!record) {
      return jsonError(c, 401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE);
    }

    const isPasswordValid = await argon2.verify(record.passwordHash, parsed.data.password);
    if (!isPasswordValid) {
      return jsonError(c, 401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE);
    }

    const token = await signSessionToken(record.user.id, sessionConfig.jwtSecret);
    setSessionCookie(c, token, sessionConfig.cookieSecure);

    return c.json({ user: record.user }, 200);
  });

  auth.get("/me", requireAuth, (c) => {
    return c.json({ user: c.get("user") }, 200);
  });

  auth.post("/logout", (c) => {
    clearSessionCookie(c, sessionConfig.cookieSecure);
    return c.json({ ok: true }, 200);
  });

  return auth;
}
