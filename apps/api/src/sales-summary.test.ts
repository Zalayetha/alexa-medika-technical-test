import { createDb } from "@alexa-medika/db";
import { salesSummaryResponseSchema } from "@alexa-medika/shared";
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

describe("GET /api/v1/sales/summary", () => {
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

  it("returns 401 when unauthenticated, with an invalid cookie, or with an expired token", async () => {
    const unauthRes = await app.request("/api/v1/sales/summary");
    expect(unauthRes.status).toBe(401);
    expect(await unauthRes.json()).toEqual({
      error: { code: "UNAUTHORIZED", message: "Unauthorized" },
    });

    const invalidRes = await app.request("/api/v1/sales/summary", {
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
    const expiredRes = await app.request("/api/v1/sales/summary", {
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
    const deletedUserRes = await app.request("/api/v1/sales/summary", {
      headers: { Cookie: `alexa_session=${deletedUserToken}` },
    });
    expect(deletedUserRes.status).toBe(401);
  });

  it("returns 403 Forbidden for User 3 who lacks canViewCharts", async () => {
    const cookie = await loginAs("user3@alexamedika.com");
    const res = await app.request("/api/v1/sales/summary", {
      headers: { Cookie: cookie },
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: { code: "FORBIDDEN", message: "Forbidden" },
    });
  });

  it("returns only Jakarta aggregates for User 2 (RLS-enforced) with exact totals and ordering", async () => {
    const cookie = await loginAs("user2@alexamedika.com");
    const res = await app.request("/api/v1/sales/summary", {
      headers: { Cookie: cookie },
    });

    expect(res.status).toBe(200);
    const body = salesSummaryResponseSchema.parse(await res.json());

    expect(body.totals).toEqual({
      revenue: 74_300_000,
      transactions: 12,
      unitsSold: 843,
      totalDiscount: 2_595_000,
    });

    expect(body.byMonth).toEqual([
      { month: "2026-07", revenue: 9_400_000, transactions: 2, unitsSold: 135 },
      { month: "2026-08", revenue: 10_500_000, transactions: 2, unitsSold: 175 },
      { month: "2026-09", revenue: 13_200_000, transactions: 2, unitsSold: 42 },
      { month: "2026-10", revenue: 12_500_000, transactions: 2, unitsSold: 224 },
      { month: "2026-11", revenue: 15_700_000, transactions: 2, unitsSold: 72 },
      { month: "2026-12", revenue: 13_000_000, transactions: 2, unitsSold: 195 },
    ]);

    expect(body.byCategory).toEqual([
      { category: "Diagnostics", revenue: 26_100_000, transactions: 4, unitsSold: 124 },
      { category: "Consumables", revenue: 17_900_000, transactions: 3, unitsSold: 420 },
      { category: "Equipment", revenue: 17_000_000, transactions: 2, unitsSold: 14 },
      { category: "Pharmaceuticals", revenue: 13_300_000, transactions: 3, unitsSold: 285 },
    ]);

    expect(body.byOffice).toEqual([
      {
        officeCode: "jakarta",
        officeName: "Jakarta",
        revenue: 74_300_000,
        transactions: 12,
        unitsSold: 843,
      },
    ]);
  });

  it("returns combined Jakarta and Surabaya aggregates for Superadmin and User 4", async () => {
    for (const email of ["superadmin@alexamedika.com", "user4@alexamedika.com"]) {
      const cookie = await loginAs(email);
      const res = await app.request("/api/v1/sales/summary", {
        headers: { Cookie: cookie },
      });

      expect(res.status).toBe(200);
      const body = salesSummaryResponseSchema.parse(await res.json());

      expect(body.totals).toEqual({
        revenue: 136_300_000,
        transactions: 24,
        unitsSold: 1_543,
        totalDiscount: 4_430_000,
      });

      expect(body.byOffice).toEqual([
        {
          officeCode: "jakarta",
          officeName: "Jakarta",
          revenue: 74_300_000,
          transactions: 12,
          unitsSold: 843,
        },
        {
          officeCode: "surabaya",
          officeName: "Surabaya",
          revenue: 62_000_000,
          transactions: 12,
          unitsSold: 700,
        },
      ]);
    }
  });

  it("enforces RLS when a single-office user filters by an unassigned office", async () => {
    const user2Cookie = await loginAs("user2@alexamedika.com");
    const res = await app.request("/api/v1/sales/summary?office=surabaya", {
      headers: { Cookie: user2Cookie },
    });

    expect(res.status).toBe(200);
    const body = salesSummaryResponseSchema.parse(await res.json());
    expect(body).toEqual({
      totals: { revenue: 0, transactions: 0, unitsSold: 0, totalDiscount: 0 },
      byMonth: [],
      byCategory: [],
      byOffice: [],
    });
  });

  it("filters accurately by office, category, from, and to, and handles empty matches", async () => {
    const adminCookie = await loginAs("superadmin@alexamedika.com");

    const surabayaRes = await app.request("/api/v1/sales/summary?office=surabaya", {
      headers: { Cookie: adminCookie },
    });
    expect(surabayaRes.status).toBe(200);
    const surabayaBody = salesSummaryResponseSchema.parse(await surabayaRes.json());
    expect(surabayaBody.totals).toEqual({
      revenue: 62_000_000,
      transactions: 12,
      unitsSold: 700,
      totalDiscount: 1_835_000,
    });
    expect(surabayaBody.byOffice.map((o) => o.officeCode)).toEqual(["surabaya"]);

    const julyJakartaRes = await app.request(
      "/api/v1/sales/summary?office=jakarta&from=2026-07-01&to=2026-07-31",
      {
        headers: { Cookie: adminCookie },
      },
    );
    expect(julyJakartaRes.status).toBe(200);
    const julyJakartaBody = salesSummaryResponseSchema.parse(await julyJakartaRes.json());
    expect(julyJakartaBody.totals).toEqual({
      revenue: 9_400_000,
      transactions: 2,
      unitsSold: 135,
      totalDiscount: 350_000,
    });
    expect(julyJakartaBody.byMonth).toEqual([
      { month: "2026-07", revenue: 9_400_000, transactions: 2, unitsSold: 135 },
    ]);

    const categoryRes = await app.request(
      "/api/v1/sales/summary?office=jakarta&category=Equipment",
      {
        headers: { Cookie: adminCookie },
      },
    );
    expect(categoryRes.status).toBe(200);
    const categoryBody = salesSummaryResponseSchema.parse(await categoryRes.json());
    expect(categoryBody.totals).toEqual({
      revenue: 17_000_000,
      transactions: 2,
      unitsSold: 14,
      totalDiscount: 860_000,
    });

    const exactDatetimeRes = await app.request(
      "/api/v1/sales/summary?office=jakarta&from=2026-07-08T03:00:00Z&to=2026-07-08T03:00:00Z",
      {
        headers: { Cookie: adminCookie },
      },
    );
    expect(exactDatetimeRes.status).toBe(200);
    const exactDatetimeBody = salesSummaryResponseSchema.parse(await exactDatetimeRes.json());
    expect(exactDatetimeBody.totals).toEqual({
      revenue: 2_900_000,
      transactions: 1,
      unitsSold: 120,
      totalDiscount: 100_000,
    });

    const emptyRes = await app.request("/api/v1/sales/summary?category=Nonexistent", {
      headers: { Cookie: adminCookie },
    });
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({
      totals: { revenue: 0, transactions: 0, unitsSold: 0, totalDiscount: 0 },
      byMonth: [],
      byCategory: [],
      byOffice: [],
    });
  });

  it("returns 400 VALIDATION_ERROR for invalid query parameters", async () => {
    const adminCookie = await loginAs("superadmin@alexamedika.com");

    const invalidCases = [
      "/api/v1/sales/summary?office=bandung",
      "/api/v1/sales/summary?from=not-a-date",
      "/api/v1/sales/summary?to=2026-13-45",
      "/api/v1/sales/summary?from=2026-12-01&to=2026-07-01",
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
