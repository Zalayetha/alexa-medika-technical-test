import { createDb } from "@alexa-medika/db";
import { salesListResponseSchema } from "@alexa-medika/shared";
import { sign } from "hono/jwt";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://alexa_app:alexa_app_password@localhost:5432/alexa_medika";
const JWT_SECRET = "test-jwt-secret-at-least-32-characters-long";

function extractCookieHeader(setCookie: string | null): string {
  if (!setCookie) {
    throw new Error("Expected Set-Cookie header");
  }
  return setCookie.split(";")[0] ?? "";
}

describe("GET /api/v1/sales", () => {
  const { db, pool } = createDb(DATABASE_URL);
  const app = createApp({
    db,
    jwtSecret: JWT_SECRET,
    cookieSecure: false,
    corsOrigin: "http://localhost:3000",
  });

  async function loginAs(email: string): Promise<string> {
    const res = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "Password123!" }),
    });
    expect(res.status).toBe(200);
    return extractCookieHeader(res.headers.get("set-cookie"));
  }

  beforeAll(async () => {
    await pool.query("SELECT 1");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("returns 401 when unauthenticated, with an invalid/expired cookie, or for a deleted user", async () => {
    const unauthRes = await app.request("/api/v1/sales");
    expect(unauthRes.status).toBe(401);
    expect(await unauthRes.json()).toEqual({
      error: { code: "UNAUTHORIZED", message: "Unauthorized" },
    });

    const invalidRes = await app.request("/api/v1/sales", {
      headers: { Cookie: "alexa_session=not-a-valid-jwt" },
    });
    expect(invalidRes.status).toBe(401);

    const now = Math.floor(Date.now() / 1000);
    const expiredToken = await sign(
      {
        sub: "01940000-0000-7000-8001-000000000001",
        iat: now - 7200,
        exp: now - 3600,
      },
      JWT_SECRET,
      "HS256",
    );
    const expiredRes = await app.request("/api/v1/sales", {
      headers: { Cookie: `alexa_session=${expiredToken}` },
    });
    expect(expiredRes.status).toBe(401);

    const deletedUserToken = await sign(
      {
        sub: "01940000-0000-7000-8001-999999999999",
        iat: now,
        exp: now + 3600,
      },
      JWT_SECRET,
      "HS256",
    );
    const deletedUserRes = await app.request("/api/v1/sales", {
      headers: { Cookie: `alexa_session=${deletedUserToken}` },
    });
    expect(deletedUserRes.status).toBe(401);
  });

  it("returns 403 Forbidden for User 2 who lacks canViewTable", async () => {
    const cookie = await loginAs("user2@alexamedika.com");
    const res = await app.request("/api/v1/sales", {
      headers: { Cookie: cookie },
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: { code: "FORBIDDEN", message: "Forbidden" },
    });
  });

  it("returns only paginated Surabaya records for User 3 (RLS-enforced) and blocks cross-office filters", async () => {
    const cookie = await loginAs("user3@alexamedika.com");

    const page1Res = await app.request("/api/v1/sales", {
      headers: { Cookie: cookie },
    });
    expect(page1Res.status).toBe(200);
    const page1 = salesListResponseSchema.parse(await page1Res.json());

    expect(page1.pagination).toEqual({
      page: 1,
      pageSize: 10,
      totalItems: 12,
      totalPages: 2,
    });
    expect(page1.data).toHaveLength(10);
    expect(page1.data.every((item) => item.officeCode === "surabaya")).toBe(true);
    expect(page1.data.every((item) => item.officeName === "Surabaya")).toBe(true);
    expect(page1.data[0]).toMatchObject({
      id: "01940000-0000-7000-8002-000000000024",
      productName: "Blood Glucose Test Strips (50pcs)",
      soldAt: "2026-12-15T06:25:00.000Z",
    });

    const page2Res = await app.request("/api/v1/sales?page=2&pageSize=10", {
      headers: { Cookie: cookie },
    });
    expect(page2Res.status).toBe(200);
    const page2 = salesListResponseSchema.parse(await page2Res.json());
    expect(page2.pagination).toEqual({
      page: 2,
      pageSize: 10,
      totalItems: 12,
      totalPages: 2,
    });
    expect(page2.data).toHaveLength(2);
    expect(page2.data[1]).toMatchObject({
      id: "01940000-0000-7000-8002-000000000013",
      productName: "Paracetamol 500mg Box",
      soldAt: "2026-07-11T03:30:00.000Z",
    });

    const crossOfficeRes = await app.request("/api/v1/sales?office=jakarta", {
      headers: { Cookie: cookie },
    });
    expect(crossOfficeRes.status).toBe(200);
    expect(await crossOfficeRes.json()).toEqual({
      data: [],
      pagination: {
        page: 1,
        pageSize: 10,
        totalItems: 0,
        totalPages: 0,
      },
    });
  });

  it("returns records from both Jakarta and Surabaya for Superadmin and User 4", async () => {
    for (const email of ["superadmin@alexamedika.com", "user4@alexamedika.com"]) {
      const cookie = await loginAs(email);
      const res = await app.request("/api/v1/sales?pageSize=24", {
        headers: { Cookie: cookie },
      });

      expect(res.status).toBe(200);
      const body = salesListResponseSchema.parse(await res.json());
      expect(body.pagination).toEqual({
        page: 1,
        pageSize: 24,
        totalItems: 24,
        totalPages: 1,
      });
      expect(new Set(body.data.map((item) => item.officeCode))).toEqual(
        new Set(["jakarta", "surabaya"]),
      );
    }
  });

  it("supports case-insensitive search across productName and category, plus office and category filters", async () => {
    const adminCookie = await loginAs("superadmin@alexamedika.com");

    const productSearchRes = await app.request("/api/v1/sales?search=paracetamol", {
      headers: { Cookie: adminCookie },
    });
    expect(productSearchRes.status).toBe(200);
    const productSearch = salesListResponseSchema.parse(await productSearchRes.json());
    expect(productSearch.pagination.totalItems).toBe(2);
    expect(productSearch.data.every((item) => item.productName.includes("Paracetamol"))).toBe(true);

    const categorySearchRes = await app.request("/api/v1/sales?search=DIAGNOSTICS", {
      headers: { Cookie: adminCookie },
    });
    expect(categorySearchRes.status).toBe(200);
    const categorySearch = salesListResponseSchema.parse(await categorySearchRes.json());
    expect(categorySearch.pagination.totalItems).toBe(7);
    expect(categorySearch.data.every((item) => item.category === "Diagnostics")).toBe(true);

    const combinedFilterRes = await app.request("/api/v1/sales?office=jakarta&category=Equipment", {
      headers: { Cookie: adminCookie },
    });
    expect(combinedFilterRes.status).toBe(200);
    const combinedFilter = salesListResponseSchema.parse(await combinedFilterRes.json());
    expect(combinedFilter.pagination.totalItems).toBe(2);
    expect(
      combinedFilter.data.every(
        (item) => item.officeCode === "jakarta" && item.category === "Equipment",
      ),
    ).toBe(true);

    const wildcardSearchRes = await app.request("/api/v1/sales?search=%25", {
      headers: { Cookie: adminCookie },
    });
    expect(wildcardSearchRes.status).toBe(200);
    const wildcardSearch = salesListResponseSchema.parse(await wildcardSearchRes.json());
    expect(wildcardSearch.pagination.totalItems).toBe(0);
    expect(wildcardSearch.data).toEqual([]);
  });

  it("supports sorting by allowed columns in asc and desc order with stable pagination", async () => {
    const adminCookie = await loginAs("superadmin@alexamedika.com");

    const highestTotalRes = await app.request(
      "/api/v1/sales?sortBy=total&sortOrder=desc&pageSize=1",
      {
        headers: { Cookie: adminCookie },
      },
    );
    expect(highestTotalRes.status).toBe(200);
    const highestTotal = salesListResponseSchema.parse(await highestTotalRes.json());
    expect(highestTotal.data[0]).toMatchObject({
      productName: "Patient Monitor 5-Parameter",
      officeCode: "jakarta",
      total: 9_200_000,
    });

    const lowestTotalRes = await app.request(
      "/api/v1/sales?sortBy=total&sortOrder=asc&pageSize=1",
      {
        headers: { Cookie: adminCookie },
      },
    );
    expect(lowestTotalRes.status).toBe(200);
    const lowestTotal = salesListResponseSchema.parse(await lowestTotalRes.json());
    expect(lowestTotal.data[0]).toMatchObject({
      productName: "Paracetamol 500mg Box",
      officeCode: "surabaya",
      total: 2_200_000,
    });

    const tiePage1Res = await app.request(
      "/api/v1/sales?sortBy=category&sortOrder=asc&page=1&pageSize=3",
      {
        headers: { Cookie: adminCookie },
      },
    );
    const tiePage2Res = await app.request(
      "/api/v1/sales?sortBy=category&sortOrder=asc&page=2&pageSize=3",
      {
        headers: { Cookie: adminCookie },
      },
    );
    const tiePage1 = salesListResponseSchema.parse(await tiePage1Res.json());
    const tiePage2 = salesListResponseSchema.parse(await tiePage2Res.json());
    const combinedIds = [...tiePage1.data, ...tiePage2.data].map((item) => item.id);
    expect(new Set(combinedIds).size).toBe(6);
  });

  it("returns 400 VALIDATION_ERROR for invalid query parameters", async () => {
    const adminCookie = await loginAs("superadmin@alexamedika.com");

    const invalidCases = [
      "/api/v1/sales?page=0",
      "/api/v1/sales?page=-1",
      "/api/v1/sales?page=abc",
      "/api/v1/sales?pageSize=0",
      "/api/v1/sales?pageSize=101",
      "/api/v1/sales?sortBy=officeId",
      "/api/v1/sales?sortOrder=random",
      "/api/v1/sales?office=bandung",
    ];

    for (const url of invalidCases) {
      const res = await app.request(url, {
        headers: { Cookie: adminCookie },
      });
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error: { code: string; message: string } };
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(body.error.message.length).toBeGreaterThan(0);
    }
  });
});
