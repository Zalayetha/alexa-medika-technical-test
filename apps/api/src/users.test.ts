import { createDb } from "@alexa-medika/db";
import {
  salesSummaryResponseSchema,
  userResponseSchema,
  usersListResponseSchema,
} from "@alexa-medika/shared";
import { sign } from "hono/jwt";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://alexa_app:alexa_app_password@localhost:5432/alexa_medika";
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

describe("User Management API (/api/v1/users)", () => {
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

  it("returns 401 on GET /, GET /:id, POST /, PATCH /:id, and DELETE /:id when unauthenticated or session is invalid/expired/deleted", async () => {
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
      {
        method: "PATCH",
        path: `/api/v1/users/${USER2_ID}`,
        body: JSON.stringify({
          permissions: { canViewCharts: false },
        }),
      },
      {
        method: "DELETE",
        path: `/api/v1/users/${USER2_ID}`,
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

      const patchRes = await app.request(`/api/v1/users/${USER2_ID}`, {
        method: "PATCH",
        headers: {
          Cookie: cookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          permissions: { canViewCharts: false },
        }),
      });
      expect(patchRes.status).toBe(403);
      expect(await patchRes.json()).toEqual({
        error: { code: "FORBIDDEN", message: "Forbidden" },
      });

      const deleteRes = await app.request(`/api/v1/users/${USER2_ID}`, {
        method: "DELETE",
        headers: { Cookie: cookie },
      });
      expect(deleteRes.status).toBe(403);
      expect(await deleteRes.json()).toEqual({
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

  it("updates a user atomically via PATCH /:id, preserves password when omitted, and handles validation/404/409", async () => {
    const adminCookie = await loginAs("superadmin@alexamedika.com");

    // Create a disposable user to update
    const createRes = await app.request("/api/v1/users", {
      method: "POST",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "patch.target@test.alexamedika.local",
        password: "InitialPassword123!",
        permissions: {
          canViewCharts: true,
          canViewTable: false,
          canViewComponentLibrary: false,
          canManageUsers: false,
        },
        offices: ["jakarta"],
      }),
    });
    expect(createRes.status).toBe(201);
    const created = userResponseSchema.parse(await createRes.json()).user;
    createdUserIds.push(created.id);

    // Malformed UUID -> 400 VALIDATION_ERROR
    const badIdRes = await app.request("/api/v1/users/not-a-uuid", {
      method: "PATCH",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ offices: ["surabaya"] }),
    });
    expect(badIdRes.status).toBe(400);
    expect(((await badIdRes.json()) as { error: { code: string } }).error.code).toBe(
      "VALIDATION_ERROR",
    );

    // Invalid JSON -> 400 VALIDATION_ERROR
    const badJsonRes = await app.request(`/api/v1/users/${created.id}`, {
      method: "PATCH",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: "{bad-json",
    });
    expect(badJsonRes.status).toBe(400);
    expect(((await badJsonRes.json()) as { error: { code: string } }).error.code).toBe(
      "VALIDATION_ERROR",
    );

    // Empty body / empty permissions / invalid fields -> 400 VALIDATION_ERROR
    const invalidBodies = [
      {},
      { permissions: {} },
      { email: "not-an-email" },
      { password: "short" },
      { offices: ["bali"] },
    ];
    for (const payload of invalidBodies) {
      const res = await app.request(`/api/v1/users/${created.id}`, {
        method: "PATCH",
        headers: {
          Cookie: adminCookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
        "VALIDATION_ERROR",
      );
    }

    // Unknown UUID -> 404 USER_NOT_FOUND
    const notFoundRes = await app.request(`/api/v1/users/${UNKNOWN_USER_ID}`, {
      method: "PATCH",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ offices: ["jakarta"] }),
    });
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toEqual({
      error: { code: "USER_NOT_FOUND", message: "User not found" },
    });

    // Conflict with another existing user's email (case-insensitive) -> 409 EMAIL_ALREADY_EXISTS
    const conflictRes = await app.request(`/api/v1/users/${created.id}`, {
      method: "PATCH",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: "  USER2@AlexaMedika.COM  " }),
    });
    expect(conflictRes.status).toBe(409);
    expect(await conflictRes.json()).toEqual({
      error: { code: "EMAIL_ALREADY_EXISTS", message: "A user with this email already exists" },
    });

    // Partial update without password: merges permissions, replaces offices, keeps own email
    const partialRes = await app.request(`/api/v1/users/${created.id}`, {
      method: "PATCH",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "  PATCH.TARGET@Test.AlexaMedika.Local ",
        permissions: { canViewTable: true },
        offices: ["surabaya", "jakarta", "surabaya"],
      }),
    });
    expect(partialRes.status).toBe(200);
    const partialJson = (await partialRes.json()) as { user: Record<string, unknown> };
    expect("passwordHash" in partialJson.user).toBe(false);
    const partialUser = userResponseSchema.parse(partialJson).user;
    expect(partialUser.email).toBe("patch.target@test.alexamedika.local");
    expect(partialUser.offices).toEqual(["jakarta", "surabaya"]);
    expect(partialUser.permissions).toEqual({
      canViewCharts: true,
      canViewTable: true,
      canViewComponentLibrary: false,
      canManageUsers: false,
    });
    expect(new Date(partialUser.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(created.updatedAt).getTime(),
    );

    // Original password still works because password was omitted
    await loginAs("patch.target@test.alexamedika.local", "InitialPassword123!");

    // Update email, password, and clear offices to []
    const fullRes = await app.request(`/api/v1/users/${created.id}`, {
      method: "PATCH",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "  Patch.Renamed@Test.AlexaMedika.Local ",
        password: "RotatedPassword123!",
        offices: [],
      }),
    });
    expect(fullRes.status).toBe(200);
    const fullUser = userResponseSchema.parse(await fullRes.json()).user;
    expect(fullUser.email).toBe("patch.renamed@test.alexamedika.local");
    expect(fullUser.offices).toEqual([]);

    // Old password fails, new password succeeds
    const oldPassRes = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "patch.renamed@test.alexamedika.local",
        password: "InitialPassword123!",
      }),
    });
    expect(oldPassRes.status).toBe(401);

    await loginAs("patch.renamed@test.alexamedika.local", "RotatedPassword123!");
  });

  it("enforces self-protection guardrails on PATCH /:id and DELETE /:id", async () => {
    const superadminCookie = await loginAs("superadmin@alexamedika.com");

    // Create a second admin so we can safely test self-update of other fields without mutating seeded superadmin
    const createAdminRes = await app.request("/api/v1/users", {
      method: "POST",
      headers: {
        Cookie: superadminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "self.admin@test.alexamedika.local",
        password: "Password123!",
        permissions: {
          canViewCharts: true,
          canViewTable: true,
          canViewComponentLibrary: false,
          canManageUsers: true,
        },
        offices: ["jakarta"],
      }),
    });
    expect(createAdminRes.status).toBe(201);
    const secondAdmin = userResponseSchema.parse(await createAdminRes.json()).user;
    createdUserIds.push(secondAdmin.id);

    const secondAdminCookie = await loginAs("self.admin@test.alexamedika.local", "Password123!");

    // Self-revoke of canManageUsers -> 400 SELF_PERMISSION_REVOKE_FORBIDDEN
    const selfRevokeRes = await app.request(`/api/v1/users/${secondAdmin.id}`, {
      method: "PATCH",
      headers: {
        Cookie: secondAdminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        permissions: { canManageUsers: false },
      }),
    });
    expect(selfRevokeRes.status).toBe(400);
    expect(await selfRevokeRes.json()).toEqual({
      error: {
        code: "SELF_PERMISSION_REVOKE_FORBIDDEN",
        message: "You cannot revoke your own user management permission",
      },
    });

    // Updating other fields on own account is allowed
    const selfUpdateRes = await app.request(`/api/v1/users/${secondAdmin.id}`, {
      method: "PATCH",
      headers: {
        Cookie: secondAdminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        permissions: { canViewComponentLibrary: true, canManageUsers: true },
        offices: ["jakarta", "surabaya"],
      }),
    });
    expect(selfUpdateRes.status).toBe(200);
    const updatedSelf = userResponseSchema.parse(await selfUpdateRes.json()).user;
    expect(updatedSelf.permissions.canViewComponentLibrary).toBe(true);
    expect(updatedSelf.permissions.canManageUsers).toBe(true);
    expect(updatedSelf.offices).toEqual(["jakarta", "surabaya"]);

    // Self-delete -> 400 SELF_DELETE_FORBIDDEN
    const selfDeleteRes = await app.request(`/api/v1/users/${secondAdmin.id}`, {
      method: "DELETE",
      headers: { Cookie: secondAdminCookie },
    });
    expect(selfDeleteRes.status).toBe(400);
    expect(await selfDeleteRes.json()).toEqual({
      error: {
        code: "SELF_DELETE_FORBIDDEN",
        message: "You cannot delete your own account",
      },
    });
  });

  it("deletes a user via DELETE /:id (cascading user_offices) and applies permission/office/deletion changes immediately", async () => {
    const adminCookie = await loginAs("superadmin@alexamedika.com");

    // Malformed UUID -> 400 VALIDATION_ERROR
    const badIdRes = await app.request("/api/v1/users/not-a-uuid", {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    expect(badIdRes.status).toBe(400);
    expect(((await badIdRes.json()) as { error: { code: string } }).error.code).toBe(
      "VALIDATION_ERROR",
    );

    // Unknown UUID -> 404 USER_NOT_FOUND
    const notFoundRes = await app.request(`/api/v1/users/${UNKNOWN_USER_ID}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toEqual({
      error: { code: "USER_NOT_FOUND", message: "User not found" },
    });

    // Create a user with charts access to Jakarta, log in as them
    const createRes = await app.request("/api/v1/users", {
      method: "POST",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "live.rbac@test.alexamedika.local",
        password: "Password123!",
        permissions: {
          canViewCharts: true,
          canViewTable: false,
          canViewComponentLibrary: false,
          canManageUsers: false,
        },
        offices: ["jakarta"],
      }),
    });
    expect(createRes.status).toBe(201);
    const targetUser = userResponseSchema.parse(await createRes.json()).user;
    createdUserIds.push(targetUser.id);

    const targetCookie = await loginAs("live.rbac@test.alexamedika.local", "Password123!");

    // Target user can initially access /api/v1/sales/summary scoped to Jakarta only
    const initialSummaryRes = await app.request("/api/v1/sales/summary", {
      headers: { Cookie: targetCookie },
    });
    expect(initialSummaryRes.status).toBe(200);
    const initialSummary = salesSummaryResponseSchema.parse(await initialSummaryRes.json());
    expect(initialSummary.byOffice.map((o) => o.officeCode)).toEqual(["jakarta"]);

    // Switch assigned office to Surabaya -> next request with SAME cookie immediately sees Surabaya only
    const officeUpdateRes = await app.request(`/api/v1/users/${targetUser.id}`, {
      method: "PATCH",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        offices: ["surabaya"],
      }),
    });
    expect(officeUpdateRes.status).toBe(200);

    const updatedSummaryRes = await app.request("/api/v1/sales/summary", {
      headers: { Cookie: targetCookie },
    });
    expect(updatedSummaryRes.status).toBe(200);
    const updatedSummary = salesSummaryResponseSchema.parse(await updatedSummaryRes.json());
    expect(updatedSummary.byOffice.map((o) => o.officeCode)).toEqual(["surabaya"]);

    // Revoke canViewCharts -> next request with the SAME cookie immediately returns 403
    const revokeRes = await app.request(`/api/v1/users/${targetUser.id}`, {
      method: "PATCH",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        permissions: { canViewCharts: false },
      }),
    });
    expect(revokeRes.status).toBe(200);

    const revokedSummaryRes = await app.request("/api/v1/sales/summary", {
      headers: { Cookie: targetCookie },
    });
    expect(revokedSummaryRes.status).toBe(403);
    expect(await revokedSummaryRes.json()).toEqual({
      error: { code: "FORBIDDEN", message: "Forbidden" },
    });

    // Delete the target user -> 204 No Content, cascades user_offices, active cookie returns 401
    const deleteRes = await app.request(`/api/v1/users/${targetUser.id}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    expect(deleteRes.status).toBe(204);
    expect(await deleteRes.text()).toBe("");

    // Subsequent GET /:id returns 404
    const getAfterDeleteRes = await app.request(`/api/v1/users/${targetUser.id}`, {
      headers: { Cookie: adminCookie },
    });
    expect(getAfterDeleteRes.status).toBe(404);

    // user_offices rows were cascaded
    const officeRows = await pool.query("SELECT 1 FROM user_offices WHERE user_id = $1", [
      targetUser.id,
    ]);
    expect(officeRows.rowCount).toBe(0);

    // Deleted user's active session cookie immediately returns 401 on /api/v1/auth/me
    const meAfterDeleteRes = await app.request("/api/v1/auth/me", {
      headers: { Cookie: targetCookie },
    });
    expect(meAfterDeleteRes.status).toBe(401);
    expect(await meAfterDeleteRes.json()).toEqual({
      error: { code: "UNAUTHORIZED", message: "Unauthorized" },
    });
  });
});
