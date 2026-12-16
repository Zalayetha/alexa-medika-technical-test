import { expect, type Page, test } from "@playwright/test";

const API_BASE_URL = "http://localhost:3001";

async function loginAs(page: Page, email: string, password = "Password123!") {
  const response = await page.request.post(`${API_BASE_URL}/api/v1/auth/login`, {
    data: { email, password },
  });
  expect(response.ok()).toBe(true);
}

test.describe("Dashboard KPI cards and sales charts (canViewCharts)", () => {
  test("Superadmin sees combined KPI totals, both charts, and can filter by office", async ({
    page,
  }) => {
    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    // Office scope badges in header
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Jakarta", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Surabaya", { exact: true }).first()).toBeVisible();

    // Combined KPI cards (all offices)
    const analyticsRegion = page.getByRole("region", { name: "Sales analytics" });
    await expect(analyticsRegion.getByText("Total Revenue")).toBeVisible();
    await expect(analyticsRegion.getByText("Rp 136,300,000")).toBeVisible();
    await expect(analyticsRegion.getByText("Transactions", { exact: true })).toBeVisible();
    await expect(analyticsRegion.getByText("24", { exact: true })).toBeVisible();
    await expect(analyticsRegion.getByText("Units Sold")).toBeVisible();
    await expect(analyticsRegion.getByText("1,543", { exact: true })).toBeVisible();
    await expect(analyticsRegion.getByText("Total Discount")).toBeVisible();
    await expect(analyticsRegion.getByText("Rp 4,430,000")).toBeVisible();

    // Both chart cards render SVG charts
    await expect(analyticsRegion.getByText("Monthly Revenue Trend")).toBeVisible();
    await expect(analyticsRegion.getByText("Revenue by Category")).toBeVisible();
    const charts = analyticsRegion.locator('[data-slot="chart"] svg');
    await expect(charts.first()).toBeVisible();
    await expect(charts.nth(1)).toBeVisible();

    // Filter by Jakarta
    const officeFilter = page.getByRole("combobox", { name: /filter by office/i });
    await expect(officeFilter).toBeVisible();
    await officeFilter.click();
    await page.getByRole("option", { name: "Jakarta" }).click();

    await expect(analyticsRegion.getByText("Rp 74,300,000")).toBeVisible();
    await expect(analyticsRegion.getByText("12", { exact: true })).toBeVisible();
    await expect(analyticsRegion.getByText("843", { exact: true })).toBeVisible();
    await expect(analyticsRegion.getByText("Rp 2,595,000")).toBeVisible();

    // Filter by Surabaya
    await officeFilter.click();
    await page.getByRole("option", { name: "Surabaya" }).click();

    await expect(analyticsRegion.getByText("Rp 62,000,000")).toBeVisible();
    await expect(analyticsRegion.getByText("12", { exact: true })).toBeVisible();
    await expect(analyticsRegion.getByText("700", { exact: true })).toBeVisible();
    await expect(analyticsRegion.getByText("Rp 1,835,000")).toBeVisible();

    // Back to All Offices
    await officeFilter.click();
    await page.getByRole("option", { name: "All Offices" }).click();
    await expect(analyticsRegion.getByText("Rp 136,300,000")).toBeVisible();
  });

  test("User 2 sees Jakarta-only KPIs via RLS and no office filter dropdown", async ({ page }) => {
    await loginAs(page, "user2@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    await expect(page.getByText("Rp 74,300,000")).toBeVisible();
    await expect(page.getByText("12", { exact: true })).toBeVisible();
    await expect(page.getByText("843", { exact: true })).toBeVisible();
    await expect(page.getByText("Rp 2,595,000")).toBeVisible();

    await expect(page.getByText("Monthly Revenue Trend")).toBeVisible();
    await expect(page.getByText("Revenue by Category")).toBeVisible();
    await expect(page.getByRole("combobox", { name: /filter by office/i })).toHaveCount(0);
  });

  test("User 3 sees no KPI cards or charts and issues zero requests to /api/v1/sales/summary", async ({
    page,
  }) => {
    let summaryRequests = 0;
    await page.route("**/api/v1/sales/summary**", (route) => {
      summaryRequests += 1;
      return route.continue();
    });

    await loginAs(page, "user3@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Surabaya", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("combobox", { name: /filter by office/i })).toHaveCount(0);
    await expect(page.getByText("Total Revenue")).toHaveCount(0);
    await expect(page.getByText("Monthly Revenue Trend")).toHaveCount(0);
    await expect(page.getByText("Revenue by Category")).toHaveCount(0);
    expect(summaryRequests).toBe(0);
  });

  test("User 4 sees combined KPI totals and office filter", async ({ page }) => {
    await loginAs(page, "user4@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    const analyticsRegion = page.getByRole("region", { name: "Sales analytics" });
    await expect(analyticsRegion.getByText("Rp 136,300,000")).toBeVisible();
    await expect(analyticsRegion.getByText("24", { exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: /filter by office/i })).toBeVisible();
  });

  test("displays inline error alert with retry and recovers when summary API fails", async ({
    page,
  }) => {
    let shouldFail = true;
    await page.route("**/api/v1/sales/summary**", (route) => {
      if (shouldFail) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            error: {
              code: "INTERNAL_ERROR",
              message: "Analytics service temporarily unavailable.",
            },
          }),
        });
      }
      return route.continue();
    });

    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    const alert = page.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Analytics service temporarily unavailable.");

    shouldFail = false;
    await page.getByRole("button", { name: /retry/i }).click();
    await expect(page.getByText("Rp 136,300,000")).toBeVisible();
    await expect(page.getByText("Monthly Revenue Trend")).toBeVisible();
  });

  test("displays clean empty state when sales summary has no records", async ({ page }) => {
    await page.route("**/api/v1/sales/summary**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          totals: {
            revenue: 0,
            transactions: 0,
            unitsSold: 0,
            totalDiscount: 0,
          },
          byMonth: [],
          byCategory: [],
          byOffice: [],
        }),
      }),
    );

    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    await expect(page.getByText(/no sales data available/i)).toBeVisible();
  });
});
