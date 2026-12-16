import { createDb } from "@alexa-medika/db";
import { userResponseSchema, usersListResponseSchema } from "@alexa-medika/shared";
import { sign } from "hono/jwt";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://alexa_app:alexa_app_123@localhost:5432/alexa_medika";
const JWT_SECRET = "test-jwt-secret-at-least-32-characters-long";

const SUPERADMIN_ID = "01940000-0000-7000-8001-000000000001";
const USER2_ID = "01940000-0000-7000-8001-000000000002";
const USER3_ID = "01940000-0000-7000-8001-000000000003";
const USER4_ID = "01940000-0000-7000-8001-000000000004";
const UNKNOWN_USER_ID = "01940000-0000-7000-8001-999999999999";

function extractCookieHeader(setCookie: string | null): string {
  if (!setCookie) {
    throw new Error("Expected Set-Cookie header");
  }
  return setCookie.split(";")[0] ?? "";
}

describe("User Management API (GET /api/v1/users, GET /:id, POST /)", () => {
  const { db, pool } = createDb(DATABASE_URL);
  const app = createApp({
    db,
    jwtSecret: JWT_SECRET,
    cookieSecure: false,
    corsOrigin: "http://localhost:3000",
  });

  const createdUserIds: string[] = [];

  async function loginAs(email: string, password = "Password123!"): Promise<string> {
    const res = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    expect(res.status).toBe(200);
    return extractCookieHeader(res.headers.get("set-cookie"));
  }

  beforeAll(async () => {
    await pool.query("SELECT 1");
  });

  afterEach(async () => {
    while (createdUserIds.length > 0) {
      const id = createdUserIds.pop();
      if (id) {
        await pool.query("DELETE FROM users WHERE id = $1", [id]);
      }
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  it("returns 401 on GET /, GET /:id, and POST / when unauthenticated or session is invalid/expired/deleted", async () => {
    const now = Math.floor(Date.now() / 1000);
    const expiredToken = await sign(
      { sub: SUPERADMIN_ID, iat: now - 7200, exp: now - 3600 },
      JWT_SECRET,
      "HS256",
    );
    const deletedUserToken = await sign(
      { sub: UNKNOWN_USER_ID, iat: now, exp: now + 3600 },
      JWT_SECRET,
      "HS256",
    );

    const endpoints: Array<{ method: string; path: string; body?: string }> = [
      { method: "GET", path: "/api/v1/users" },
      { method: "GET", path: `/api/v1/users/${SUPERADMIN_ID}` },
      {
        method: "POST",
        path: "/api/v1/users",
        body: JSON.stringify({
          email: "unauth@test.alexamedika.local",
          password: "Password123!",
        }),
      },
    ];

    const invalidCookies: Array<string | undefined> = [
      undefined,
      "alexa_session=not-a-valid-jwt",
      `alexa_session=${expiredToken}`,
      `alexa_session=${deletedUserToken}`,
    ];

    for (const endpoint of endpoints) {
      for (const cookie of invalidCookies) {
        const headers: Record<string, string> = {};
        if (cookie) {
          headers.Cookie = cookie;
        }
        if (endpoint.body) {
          headers["Content-Type"] = "application/json";
        }
        const res = await app.request(endpoint.path, {
          method: endpoint.method,
          headers,
          body: endpoint.body,
        });
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        });
      }
    }
  });

  it("returns 403 for authenticated users without canManageUsers (User 2, User 3, User 4)", async () => {
    const unauthorizedEmails = [
      "user2@alexamedika.com",
      "user3@alexamedika.com",
      "user4@alexamedika.com",
    ];

    for (const email of unauthorizedEmails) {
      const cookie = await loginAs(email);

      const listRes = await app.request("/api/v1/users", {
        headers: { Cookie: cookie },
      });
      expect(listRes.status).toBe(403);
      expect(await listRes.json()).toEqual({
        error: { code: "FORBIDDEN", message: "Forbidden" },
      });

      const getRes = await app.request(`/api/v1/users/${SUPERADMIN_ID}`, {
        headers: { Cookie: cookie },
      });
      expect(getRes.status).toBe(403);
      expect(await getRes.json()).toEqual({
        error: { code: "FORBIDDEN", message: "Forbidden" },
      });

      const createRes = await app.request("/api/v1/users", {
        method: "POST",
        headers: {
          Cookie: cookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "forbidden@test.alexamedika.local",
          password: "Password123!",
        }),
      });
      expect(createRes.status).toBe(403);
      expect(await createRes.json()).toEqual({
        error: { code: "FORBIDDEN", message: "Forbidden" },
      });
    }
  });

  it("lists seeded users with pagination, case-insensitive search, office filter, and no passwordHash", async () => {
    const cookie = await loginAs("superadmin@alexamedika.com");

    // Full list ordered deterministically by createdAt asc, id asc
    const listRes = await app.request("/api/v1/users", {
      headers: { Cookie: cookie },
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { data: Array<Record<string, unknown>> };
    const parsed = usersListResponseSchema.parse(listBody);
    expect(parsed.pagination).toEqual({
      page: 1,
      pageSize: 10,
      totalItems: 4,
      totalPages: 1,
    });
    expect(parsed.data.map((u) => u.id)).toEqual([SUPERADMIN_ID, USER2_ID, USER3_ID, USER4_ID]);
    for (const item of listBody.data) {
      expect("passwordHash" in item).toBe(false);
    }

    // Pagination (page 2 of pageSize 2)
    const page2Res = await app.request("/api/v1/users?page=2&pageSize=2", {
      headers: { Cookie: cookie },
    });
    expect(page2Res.status).toBe(200);
    const page2 = usersListResponseSchema.parse(await page2Res.json());
    expect(page2.pagination).toEqual({
      page: 2,
      pageSize: 2,
      totalItems: 4,
      totalPages: 2,
    });
    expect(page2.data.map((u) => u.id)).toEqual([USER3_ID, USER4_ID]);

    // Case-insensitive email search
    const searchRes = await app.request("/api/v1/users?search=USER3", {
      headers: { Cookie: cookie },
    });
    expect(searchRes.status).toBe(200);
    const searchBody = usersListResponseSchema.parse(await searchRes.json());
    expect(searchBody.data.map((u) => u.email)).toEqual(["user3@alexamedika.com"]);
    expect(searchBody.pagination.totalItems).toBe(1);

    // Escapes LIKE wildcards
    const wildcardRes = await app.request("/api/v1/users?search=%25", {
      headers: { Cookie: cookie },
    });
    expect(wildcardRes.status).toBe(200);
    const wildcardBody = usersListResponseSchema.parse(await wildcardRes.json());
    expect(wildcardBody.data).toEqual([]);
    expect(wildcardBody.pagination.totalItems).toBe(0);
    expect(wildcardBody.pagination.totalPages).toBe(0);

    // Filter by office = jakarta (Superadmin, User 2, User 4)
    const jakartaRes = await app.request("/api/v1/users?office=jakarta", {
      headers: { Cookie: cookie },
    });
    expect(jakartaRes.status).toBe(200);
    const jakartaBody = usersListResponseSchema.parse(await jakartaRes.json());
    expect(jakartaBody.data.map((u) => u.id)).toEqual([SUPERADMIN_ID, USER2_ID, USER4_ID]);
    // Ensure filtered users still return ALL their assigned offices (not just the filtered office)
    expect(jakartaBody.data[0]?.offices).toEqual(["jakarta", "surabaya"]);

    // Filter by office = surabaya (Superadmin, User 3, User 4)
    const surabayaRes = await app.request("/api/v1/users?office=surabaya", {
      headers: { Cookie: cookie },
    });
    expect(surabayaRes.status).toBe(200);
    const surabayaBody = usersListResponseSchema.parse(await surabayaRes.json());
    expect(surabayaBody.data.map((u) => u.id)).toEqual([SUPERADMIN_ID, USER3_ID, USER4_ID]);

    // Invalid query parameters -> 400 VALIDATION_ERROR
    for (const invalidQuery of ["page=0", "pageSize=101", "office=bali"]) {
      const badRes = await app.request(`/api/v1/users?${invalidQuery}`, {
        headers: { Cookie: cookie },
      });
      expect(badRes.status).toBe(400);
      const badBody = (await badRes.json()) as { error: { code: string } };
      expect(badBody.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("gets a single user by UUID and returns 400 for invalid UUID or 404 when not found", async () => {
    const cookie = await loginAs("superadmin@alexamedika.com");

    const okRes = await app.request(`/api/v1/users/${USER2_ID}`, {
      headers: { Cookie: cookie },
    });
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as { user: Record<string, unknown> };
    expect("passwordHash" in okJson.user).toBe(false);
    const parsed = userResponseSchema.parse(okJson);
    expect(parsed.user.id).toBe(USER2_ID);
    expect(parsed.user.email).toBe("user2@alexamedika.com");
    expect(parsed.user.offices).toEqual(["jakarta"]);
    expect(parsed.user.permissions).toEqual({
      canViewCharts: true,
      canViewTable: false,
      canViewComponentLibrary: false,
      canManageUsers: false,
    });

    const badIdRes = await app.request("/api/v1/users/not-a-uuid", {
      headers: { Cookie: cookie },
    });
    expect(badIdRes.status).toBe(400);
    const badIdJson = (await badIdRes.json()) as { error: { code: string } };
    expect(badIdJson.error.code).toBe("VALIDATION_ERROR");

    const notFoundRes = await app.request(`/api/v1/users/${UNKNOWN_USER_ID}`, {
      headers: { Cookie: cookie },
    });
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toEqual({
      error: { code: "USER_NOT_FOUND", message: "User not found" },
    });
  });

  it("creates a user atomically with normalized email, argon2id password, permissions, and deduplicated offices", async () => {
    const cookie = await loginAs("superadmin@alexamedika.com");

    const createRes = await app.request("/api/v1/users", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "  New.Analyst@Test.AlexaMedika.Local  ",
        password: "StrongPassword123!",
        permissions: {
          canViewCharts: true,
          canViewTable: true,
          canViewComponentLibrary: false,
          canManageUsers: false,
        },
        offices: ["surabaya", "jakarta", "surabaya"],
      }),
    });

    expect(createRes.status).toBe(201);
    const createJson = (await createRes.json()) as { user: Record<string, unknown> };
    expect("passwordHash" in createJson.user).toBe(false);
    const created = userResponseSchema.parse(createJson).user;
    createdUserIds.push(created.id);

    expect(created.email).toBe("new.analyst@test.alexamedika.local");
    expect(created.offices).toEqual(["jakarta", "surabaya"]);
    expect(created.permissions).toEqual({
      canViewCharts: true,
      canViewTable: true,
      canViewComponentLibrary: false,
      canManageUsers: false,
    });

    // Newly created user can immediately log in with the password
    const newUserCookie = await loginAs("new.analyst@test.alexamedika.local", "StrongPassword123!");
    const meRes = await app.request("/api/v1/auth/me", {
      headers: { Cookie: newUserCookie },
    });
    expect(meRes.status).toBe(200);
    expect(userResponseSchema.parse(await meRes.json()).user.id).toBe(created.id);

    // Wrong password fails login
    const wrongPassRes = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "new.analyst@test.alexamedika.local",
        password: "WrongPassword123!",
      }),
    });
    expect(wrongPassRes.status).toBe(401);

    // Defaults permissions to false and offices to [] when omitted
    const minimalRes = await app.request("/api/v1/users", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "minimal@test.alexamedika.local",
        password: "Password123!",
      }),
    });
    expect(minimalRes.status).toBe(201);
    const minimalUser = userResponseSchema.parse(await minimalRes.json()).user;
    createdUserIds.push(minimalUser.id);
    expect(minimalUser.offices).toEqual([]);
    expect(minimalUser.permissions).toEqual({
      canViewCharts: false,
      canViewTable: false,
      canViewComponentLibrary: false,
      canManageUsers: false,
    });
  });

  it("rejects duplicate emails with 409 EMAIL_ALREADY_EXISTS and invalid payloads with 400 VALIDATION_ERROR", async () => {
    const cookie = await loginAs("superadmin@alexamedika.com");

    // Duplicate of seeded account with different casing/whitespace
    const dupRes = await app.request("/api/v1/users", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "  SUPERADMIN@AlexaMedika.COM ",
        password: "Password123!",
      }),
    });
    expect(dupRes.status).toBe(409);
    expect(await dupRes.json()).toEqual({
      error: { code: "EMAIL_ALREADY_EXISTS", message: "A user with this email already exists" },
    });

    // Invalid JSON
    const badJsonRes = await app.request("/api/v1/users", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: "{not-json",
    });
    expect(badJsonRes.status).toBe(400);
    expect(((await badJsonRes.json()) as { error: { code: string } }).error.code).toBe(
      "VALIDATION_ERROR",
    );

    // Invalid payloads: bad email, short password (<8), invalid office
    const invalidPayloads = [
      { email: "not-an-email", password: "Password123!" },
      { email: "short@test.alexamedika.local", password: "short" },
      { email: "office@test.alexamedika.local", password: "Password123!", offices: ["bali"] },
    ];

    for (const payload of invalidPayloads) {
      const res = await app.request("/api/v1/users", {
        method: "POST",
        headers: {
          Cookie: cookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
        "VALIDATION_ERROR",
      );
    }
  });
});
