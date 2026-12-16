import { createDb, offices, sales, userOffices, users, withUserRls } from "@alexa-medika/db";
import type { Permissions } from "@alexa-medika/shared";
import argon2 from "argon2";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { sign } from "hono/jwt";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app";
import { type AuthEnv, createRequireAuth, requirePermission } from "./auth/middleware";

function extractCookieHeader(setCookie: string | null): string {
  if (!setCookie) {
    throw new Error("Expected Set-Cookie header");
  }
  return setCookie.split(";")[0] ?? "";
}

function extractTokenFromCookie(cookieHeader: string): string {
  const [, value = ""] = cookieHeader.split("=");
  return value;
}

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://alexa_app:alexa_app_password@localhost:5432/alexa_medika";
const JWT_SECRET = "test-jwt-secret-at-least-32-characters-long";

describe("Auth & Authorization API", () => {
  const { db, pool } = createDb(DATABASE_URL);
  const app = createApp({
    db,
    jwtSecret: JWT_SECRET,
    cookieSecure: false,
    corsOrigin: "http://localhost:3000",
  });

  beforeAll(async () => {
    // Verify DB is reachable before running integration tests
    await pool.query("SELECT 1");
  });

  afterAll(async () => {
    await pool.end();
  });

  describe("POST /api/v1/auth/login", () => {
    it("authenticates all 4 seeded users, sets an httpOnly session cookie, and omits passwordHash", async () => {
      const seededUsers = [
        {
          id: "01940000-0000-7000-8001-000000000001",
          email: "superadmin@alexamedika.com",
          offices: ["jakarta", "surabaya"],
          permissions: {
            canViewCharts: true,
            canViewTable: true,
            canViewComponentLibrary: true,
            canManageUsers: true,
          },
        },
        {
          id: "01940000-0000-7000-8001-000000000002",
          email: "user2@alexamedika.com",
          offices: ["jakarta"],
          permissions: {
            canViewCharts: true,
            canViewTable: false,
            canViewComponentLibrary: false,
            canManageUsers: false,
          },
        },
        {
          id: "01940000-0000-7000-8001-000000000003",
          email: "user3@alexamedika.com",
          offices: ["surabaya"],
          permissions: {
            canViewCharts: false,
            canViewTable: true,
            canViewComponentLibrary: false,
            canManageUsers: false,
          },
        },
        {
          id: "01940000-0000-7000-8001-000000000004",
          email: "user4@alexamedika.com",
          offices: ["jakarta", "surabaya"],
          permissions: {
            canViewCharts: true,
            canViewTable: true,
            canViewComponentLibrary: true,
            canManageUsers: false,
          },
        },
      ];

      for (const expectedUser of seededUsers) {
        const response = await app.request("/api/v1/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: expectedUser.email,
            password: "Password123!",
          }),
        });

        expect(response.status, expectedUser.email).toBe(200);

        const setCookie = response.headers.get("set-cookie");
        expect(setCookie, expectedUser.email).toBeTruthy();
        expect(setCookie, expectedUser.email).toContain("alexa_session=");
        expect(setCookie, expectedUser.email).toContain("HttpOnly");
        expect(setCookie, expectedUser.email).toContain("SameSite=Lax");
        expect(setCookie, expectedUser.email).toContain("Path=/");
        expect(setCookie, expectedUser.email).toContain("Max-Age=3600");
        expect(setCookie, expectedUser.email).not.toContain("Secure");

        const body = (await response.json()) as {
          user: Record<string, unknown>;
        };
        expect(body.user, expectedUser.email).toMatchObject(expectedUser);
        expect(body.user, expectedUser.email).not.toHaveProperty("passwordHash");
        expect(body.user, expectedUser.email).not.toHaveProperty("password_hash");
      }
    });

    it("handles case-insensitive and whitespace-padded emails", async () => {
      const response = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "  SuperAdmin@AlexaMedika.COM  ",
          password: "Password123!",
        }),
      });

      expect(response.status).toBe(200);
      const body = (await response.json()) as { user: { email: string } };
      expect(body.user.email).toBe("superadmin@alexamedika.com");
    });

    it("returns the exact same 401 error for unknown email and wrong password", async () => {
      const unknownEmailRes = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "nobody@alexamedika.com",
          password: "Password123!",
        }),
      });

      const wrongPasswordRes = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "superadmin@alexamedika.com",
          password: "WrongPassword!",
        }),
      });

      expect(unknownEmailRes.status).toBe(401);
      expect(wrongPasswordRes.status).toBe(401);

      const unknownBody = await unknownEmailRes.json();
      const wrongBody = await wrongPasswordRes.json();

      expect(unknownBody).toEqual({
        error: {
          code: "UNAUTHORIZED",
          message: "Invalid email or password",
        },
      });
      expect(wrongBody).toEqual(unknownBody);
    });

    it("returns 400 on malformed JSON or invalid login payload", async () => {
      const invalidJsonRes = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-json",
      });
      expect(invalidJsonRes.status).toBe(400);
      expect(await invalidJsonRes.json()).toMatchObject({
        error: { code: "VALIDATION_ERROR" },
      });

      const invalidEmailRes = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-an-email", password: "" }),
      });
      expect(invalidEmailRes.status).toBe(400);
      expect(await invalidEmailRes.json()).toMatchObject({
        error: {
          code: "VALIDATION_ERROR",
          details: [
            expect.objectContaining({ path: "email" }),
            expect.objectContaining({ path: "password" }),
          ],
        },
      });
    });

    it("defaults cookieSecure to true when omitted", async () => {
      const secureApp = createApp({
        db,
        jwtSecret: JWT_SECRET,
      });

      const response = await secureApp.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "superadmin@alexamedika.com",
          password: "Password123!",
        }),
      });

      expect(response.status).toBe(200);
      expect(response.headers.get("set-cookie")).toContain("Secure");
    });
  });

  describe("GET /api/v1/auth/me", () => {
    it("returns the authenticated user for a valid session cookie and issues a minimal JWT (sub, iat, exp)", async () => {
      const loginRes = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "user2@alexamedika.com",
          password: "Password123!",
        }),
      });
      const cookie = extractCookieHeader(loginRes.headers.get("set-cookie"));
      const token = extractTokenFromCookie(cookie);

      // Verify JWT payload contains only sub, iat, exp (no permissions or offices)
      const payloadJson = Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8");
      const payload = JSON.parse(payloadJson) as Record<string, unknown>;
      expect(Object.keys(payload).toSorted()).toEqual(["exp", "iat", "sub"]);
      expect(payload.sub).toBe("01940000-0000-7000-8001-000000000002");
      expect(Number(payload.exp) - Number(payload.iat)).toBe(3600);

      const meRes = await app.request("/api/v1/auth/me", {
        headers: { Cookie: cookie },
      });

      expect(meRes.status).toBe(200);
      const body = (await meRes.json()) as { user: Record<string, unknown> };
      expect(body.user).toMatchObject({
        id: "01940000-0000-7000-8001-000000000002",
        email: "user2@alexamedika.com",
        offices: ["jakarta"],
        permissions: {
          canViewCharts: true,
          canViewTable: false,
          canViewComponentLibrary: false,
          canManageUsers: false,
        },
      });
      expect(body.user).not.toHaveProperty("passwordHash");
    });

    it("returns 401 when cookie is missing, malformed, wrong secret, wrong algorithm, or expired", async () => {
      const now = Math.floor(Date.now() / 1000);
      const userId = "01940000-0000-7000-8001-000000000001";

      const wrongSecretToken = await sign(
        { sub: userId, iat: now, exp: now + 3600 },
        "completely-different-secret-value-12345",
        "HS256",
      );
      const wrongAlgToken = await sign(
        { sub: userId, iat: now, exp: now + 3600 },
        JWT_SECRET,
        "HS512",
      );
      const expiredToken = await sign(
        { sub: userId, iat: now - 7200, exp: now - 3600 },
        JWT_SECRET,
        "HS256",
      );

      const cases = [
        { name: "missing cookie", headers: {} as Record<string, string> },
        { name: "malformed token", headers: { Cookie: "alexa_session=not-a-jwt" } },
        { name: "wrong secret", headers: { Cookie: `alexa_session=${wrongSecretToken}` } },
        { name: "wrong algorithm", headers: { Cookie: `alexa_session=${wrongAlgToken}` } },
        { name: "expired token", headers: { Cookie: `alexa_session=${expiredToken}` } },
      ];

      for (const testCase of cases) {
        const res = await app.request("/api/v1/auth/me", { headers: testCase.headers });
        expect(res.status, testCase.name).toBe(401);
        expect(await res.json(), testCase.name).toMatchObject({
          error: { code: "UNAUTHORIZED" },
        });
      }
    });
  });

  describe("POST /api/v1/auth/logout", () => {
    it("clears the session cookie and succeeds idempotently with or without a cookie", async () => {
      const loginRes = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "superadmin@alexamedika.com",
          password: "Password123!",
        }),
      });
      const activeCookie = extractCookieHeader(loginRes.headers.get("set-cookie"));

      const withCookieRes = await app.request("/api/v1/auth/logout", {
        method: "POST",
        headers: { Cookie: activeCookie },
      });
      expect(withCookieRes.status).toBe(200);
      expect(await withCookieRes.json()).toEqual({ ok: true });
      const clearedCookie = withCookieRes.headers.get("set-cookie");
      expect(clearedCookie).toContain("alexa_session=;");
      expect(clearedCookie).toContain("Max-Age=0");
      expect(clearedCookie).toContain("HttpOnly");
      expect(clearedCookie).toContain("SameSite=Lax");
      expect(clearedCookie).toContain("Path=/");

      const noCookieRes = await app.request("/api/v1/auth/logout", {
        method: "POST",
      });
      expect(noCookieRes.status).toBe(200);
      expect(await noCookieRes.json()).toEqual({ ok: true });
      expect(noCookieRes.headers.get("set-cookie")).toContain("Max-Age=0");
    });
  });

  describe("Fresh DB user lookup on every request", () => {
    it("immediately reflects permission/office changes and rejects deleted users with 401", async () => {
      const tempEmail = `temp-auth-test-${Date.now()}@alexamedika.com`;
      const passwordHash = await argon2.hash("TempPass123!", { type: argon2.argon2id });

      const [created] = await db
        .insert(users)
        .values({
          email: tempEmail,
          passwordHash,
          allowDashboardChart: true,
          allowDashboardTable: false,
          allowComponentLibrary: false,
          allowUserManagement: false,
        })
        .returning({ id: users.id });

      const tempUserId = created?.id;
      if (!tempUserId) {
        throw new Error("Failed to insert temporary test user");
      }

      try {
        const [jakarta] = await db
          .select({ id: offices.id })
          .from(offices)
          .where(eq(offices.code, "jakarta"))
          .limit(1);
        const [surabaya] = await db
          .select({ id: offices.id })
          .from(offices)
          .where(eq(offices.code, "surabaya"))
          .limit(1);

        if (!jakarta || !surabaya) {
          throw new Error("Seeded offices jakarta/surabaya not found");
        }

        await db.insert(userOffices).values({ userId: tempUserId, officeId: jakarta.id });

        const loginRes = await app.request("/api/v1/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: tempEmail, password: "TempPass123!" }),
        });
        expect(loginRes.status).toBe(200);
        const cookie = extractCookieHeader(loginRes.headers.get("set-cookie"));

        // Mutate permissions and offices in PostgreSQL without re-logging in
        await db
          .update(users)
          .set({ allowDashboardChart: false, allowDashboardTable: true })
          .where(eq(users.id, tempUserId));
        await db.insert(userOffices).values({ userId: tempUserId, officeId: surabaya.id });

        const updatedMeRes = await app.request("/api/v1/auth/me", {
          headers: { Cookie: cookie },
        });
        expect(updatedMeRes.status).toBe(200);
        const updatedBody = (await updatedMeRes.json()) as { user: Record<string, unknown> };
        expect(updatedBody.user).toMatchObject({
          offices: ["jakarta", "surabaya"],
          permissions: {
            canViewCharts: false,
            canViewTable: true,
            canViewComponentLibrary: false,
            canManageUsers: false,
          },
        });

        // Delete the user; the unexpired JWT must immediately return 401
        await db.delete(users).where(eq(users.id, tempUserId));

        const deletedMeRes = await app.request("/api/v1/auth/me", {
          headers: { Cookie: cookie },
        });
        expect(deletedMeRes.status).toBe(401);
        expect(await deletedMeRes.json()).toMatchObject({
          error: { code: "UNAUTHORIZED" },
        });
      } finally {
        await db.delete(users).where(eq(users.id, tempUserId));
      }
    });
  });

  describe("Authorization middleware (requirePermission) & RLS handoff", () => {
    const protectedApp = createApp({
      db,
      jwtSecret: JWT_SECRET,
      cookieSecure: false,
      corsOrigin: "http://localhost:3000",
    });

    const requireAuth = createRequireAuth(db, JWT_SECRET);
    const probe = new Hono<AuthEnv>();
    probe.use("*", requireAuth);
    probe.get("/charts", requirePermission("canViewCharts"), (c) => c.json({ ok: true }));
    probe.get("/table", requirePermission("canViewTable"), (c) => c.json({ ok: true }));
    probe.get("/components", requirePermission("canViewComponentLibrary"), (c) =>
      c.json({ ok: true }),
    );
    probe.get("/users", requirePermission("canManageUsers"), (c) => c.json({ ok: true }));
    probe.get("/rls-sales", async (c) => {
      const user = c.get("user");
      const rows = await withUserRls(db, user.id, (tx) =>
        tx
          .select({ officeCode: offices.code })
          .from(sales)
          .innerJoin(offices, eq(sales.officeId, offices.id)),
      );
      const uniqueOffices = [...new Set(rows.map((r) => r.officeCode))].toSorted();
      return c.json({ count: rows.length, offices: uniqueOffices });
    });
    protectedApp.route("/api/v1/_test", probe);

    async function loginAs(email: string): Promise<string> {
      const res = await protectedApp.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "Password123!" }),
      });
      expect(res.status, `login failed for ${email}`).toBe(200);
      return extractCookieHeader(res.headers.get("set-cookie"));
    }

    it("enforces the 4-user RBAC permission matrix with 200/403", async () => {
      const matrix: Array<{
        email: string;
        expected: Record<keyof Permissions, number>;
      }> = [
        {
          email: "superadmin@alexamedika.com",
          expected: {
            canViewCharts: 200,
            canViewTable: 200,
            canViewComponentLibrary: 200,
            canManageUsers: 200,
          },
        },
        {
          email: "user2@alexamedika.com",
          expected: {
            canViewCharts: 200,
            canViewTable: 403,
            canViewComponentLibrary: 403,
            canManageUsers: 403,
          },
        },
        {
          email: "user3@alexamedika.com",
          expected: {
            canViewCharts: 403,
            canViewTable: 200,
            canViewComponentLibrary: 403,
            canManageUsers: 403,
          },
        },
        {
          email: "user4@alexamedika.com",
          expected: {
            canViewCharts: 200,
            canViewTable: 200,
            canViewComponentLibrary: 200,
            canManageUsers: 403,
          },
        },
      ];

      const paths: Record<keyof Permissions, string> = {
        canViewCharts: "/api/v1/_test/charts",
        canViewTable: "/api/v1/_test/table",
        canViewComponentLibrary: "/api/v1/_test/components",
        canManageUsers: "/api/v1/_test/users",
      };

      for (const row of matrix) {
        const cookie = await loginAs(row.email);
        for (const [permission, expectedStatus] of Object.entries(row.expected) as Array<
          [keyof Permissions, number]
        >) {
          const res = await protectedApp.request(paths[permission], {
            headers: { Cookie: cookie },
          });
          expect(res.status, `${row.email} -> ${permission}`).toBe(expectedStatus);
          if (expectedStatus === 403) {
            expect(await res.json()).toEqual({
              error: {
                code: "FORBIDDEN",
                message: "Forbidden",
              },
            });
          }
        }
      }
    });

    it("passes authenticated user ID into withUserRls to isolate sales rows by office", async () => {
      const cases = [
        {
          email: "superadmin@alexamedika.com",
          expectedCount: 24,
          expectedOffices: ["jakarta", "surabaya"],
        },
        {
          email: "user2@alexamedika.com",
          expectedCount: 12,
          expectedOffices: ["jakarta"],
        },
        {
          email: "user3@alexamedika.com",
          expectedCount: 12,
          expectedOffices: ["surabaya"],
        },
        {
          email: "user4@alexamedika.com",
          expectedCount: 24,
          expectedOffices: ["jakarta", "surabaya"],
        },
      ];

      for (const testCase of cases) {
        const cookie = await loginAs(testCase.email);
        const res = await protectedApp.request("/api/v1/_test/rls-sales", {
          headers: { Cookie: cookie },
        });
        expect(res.status, testCase.email).toBe(200);
        expect(await res.json(), testCase.email).toEqual({
          count: testCase.expectedCount,
          offices: testCase.expectedOffices,
        });
      }
    });
  });
});
