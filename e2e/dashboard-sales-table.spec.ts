import { expect, type Page, test } from "@playwright/test";

const API_BASE_URL = "http://localhost:3001";

async function loginAs(page: Page, email: string, password = "Password123!") {
  const response = await page.request.post(`${API_BASE_URL}/api/v1/auth/login`, {
    data: { email, password },
  });
  expect(response.ok()).toBe(true);
}

test.describe("Dashboard Sales Data Table (canViewTable)", () => {
  test("Superadmin sees 24 combined sales records paginated 10 per page", async ({ page }) => {
    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    await expect(page.getByRole("heading", { name: "Sales Transactions" })).toBeVisible();
    const table = page.getByRole("table", { name: /sales transactions/i });
    await expect(table).toBeVisible();

    // 10 rows on page 1 of 3 (24 total)
    const rows = table.locator("tbody tr");
    await expect(rows).toHaveCount(10);
    await expect(page.getByText(/showing 1–10 of 24 records/i)).toBeVisible();
    await expect(page.getByText(/page 1 of 3/i)).toBeVisible();

    // Default sort is soldAt desc — latest record is Dec 15, 2026 (Surabaya)
    await expect(rows.first()).toContainText("Blood Glucose Test Strips (50pcs)");
    await expect(rows.first()).toContainText("Surabaya");
    await expect(rows.first()).toContainText("Dec 15, 2026");
  });

  test("User 3 sees Surabaya-only 12 sales records via RLS and no office filter", async ({
    page,
  }) => {
    await loginAs(page, "user3@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    const table = page.getByRole("table", { name: /sales transactions/i });
    await expect(table).toBeVisible();
    await expect(page.getByText(/showing 1–10 of 12 records/i)).toBeVisible();
    await expect(page.getByText(/page 1 of 2/i)).toBeVisible();
    await expect(page.getByRole("combobox", { name: /filter by office/i })).toHaveCount(0);

    // Every visible row belongs to Surabaya
    const rows = table.locator("tbody tr");
    await expect(rows).toHaveCount(10);
    await expect(table.locator("tbody")).not.toContainText("Jakarta");
  });

  test("User 2 sees no sales table and issues zero requests to GET /api/v1/sales", async ({
    page,
  }) => {
    let salesListRequests = 0;
    await page.route("**/api/v1/sales**", (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/v1/sales") {
        salesListRequests += 1;
      }
      return route.continue();
    });

    await loginAs(page, "user2@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    await expect(page.getByText("Total Revenue")).toBeVisible();
    await expect(page.getByRole("table", { name: /sales transactions/i })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Sales Transactions" })).toHaveCount(0);
    expect(salesListRequests).toBe(0);
  });

  test("User 4 sees combined 24 sales records", async ({ page }) => {
    await loginAs(page, "user4@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    await expect(page.getByRole("table", { name: /sales transactions/i })).toBeVisible();
    await expect(page.getByText(/showing 1–10 of 24 records/i)).toBeVisible();
  });

  test("supports pagination, debounced search, category filter, office filter sync, and page-1 reset", async ({
    page,
  }) => {
    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    const table = page.getByRole("table", { name: /sales transactions/i });
    const rows = table.locator("tbody tr");
    const nextButton = page.getByRole("button", { name: /^next$/i });
    const prevButton = page.getByRole("button", { name: /^previous$/i });

    await expect(prevButton).toBeDisabled();
    await expect(nextButton).toBeEnabled();

    // Navigate to page 2 and page 3
    await nextButton.click();
    await expect(page.getByText(/showing 11–20 of 24 records/i)).toBeVisible();
    await expect(page.getByText(/page 2 of 3/i)).toBeVisible();
    await expect(rows).toHaveCount(10);

    await nextButton.click();
    await expect(page.getByText(/showing 21–24 of 24 records/i)).toBeVisible();
    await expect(page.getByText(/page 3 of 3/i)).toBeVisible();
    await expect(rows).toHaveCount(4);
    await expect(nextButton).toBeDisabled();

    // Debounced search resets to page 1
    const searchInput = page.getByRole("searchbox", { name: /search sales/i });
    await searchInput.fill("Oximeter");
    await expect(page.getByText(/showing 1–2 of 2 records/i)).toBeVisible();
    await expect(page.getByText(/page 1 of 1/i)).toBeVisible();
    await expect(rows).toHaveCount(2);
    await expect(table.locator("tbody")).toContainText("Portable Pulse Oximeter");

    // Clear search and move to page 2, then filter by category -> resets to page 1
    await searchInput.fill("");
    await expect(page.getByText(/showing 1–10 of 24 records/i)).toBeVisible();
    await nextButton.click();
    await expect(page.getByText(/page 2 of 3/i)).toBeVisible();

    const categoryFilter = page.getByRole("combobox", { name: /filter by category/i });
    await categoryFilter.click();
    await page.getByRole("option", { name: "Equipment" }).click();
    await expect(page.getByText(/showing 1–5 of 5 records/i)).toBeVisible();
    await expect(page.getByText(/page 1 of 1/i)).toBeVisible();
    await expect(rows).toHaveCount(5);

    // Reset category to All Categories, go to page 2, then filter by office -> resets to page 1
    await categoryFilter.click();
    await page.getByRole("option", { name: "All Categories" }).click();
    await expect(page.getByText(/showing 1–10 of 24 records/i)).toBeVisible();
    await nextButton.click();
    await expect(page.getByText(/page 2 of 3/i)).toBeVisible();

    const officeFilter = page.getByRole("combobox", { name: /filter by office/i });
    await officeFilter.click();
    await page.getByRole("option", { name: "Jakarta" }).click();
    await expect(page.getByText(/showing 1–10 of 12 records/i)).toBeVisible();
    await expect(page.getByText(/page 1 of 2/i)).toBeVisible();
    await expect(rows).toHaveCount(10);
    await expect(table.locator("tbody")).not.toContainText("Surabaya");
  });

  test("sorts table rows via clickable column headers with aria-sort", async ({ page }) => {
    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    const table = page.getByRole("table", { name: /sales transactions/i });
    const rows = table.locator("tbody tr");
    const totalHeader = table.locator("th", { hasText: "Total" });
    const soldAtHeader = table.locator("th", { hasText: "Sold At" });

    // Default sort is Sold At descending
    await expect(soldAtHeader).toHaveAttribute("aria-sort", "descending");
    await expect(totalHeader).not.toHaveAttribute("aria-sort", /.+/);

    // Click Total -> ascending (lowest total first: Rp 2,200,000)
    await table.getByRole("button", { name: "Total" }).click();
    await expect(totalHeader).toHaveAttribute("aria-sort", "ascending");
    await expect(soldAtHeader).not.toHaveAttribute("aria-sort", /.+/);
    await expect(rows.first()).toContainText("Rp 2,200,000");

    // Click Total again -> descending (highest total first: Rp 9,200,000)
    await table.getByRole("button", { name: "Total" }).click();
    await expect(totalHeader).toHaveAttribute("aria-sort", "descending");
    await expect(rows.first()).toContainText("Patient Monitor 5-Parameter");
    await expect(rows.first()).toContainText("Rp 9,200,000");
  });

  test("displays empty state for unmatched search and clears filters cleanly", async ({ page }) => {
    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    const searchInput = page.getByRole("searchbox", { name: /search sales/i });
    await searchInput.fill("NonExistentMedicalDeviceXYZ");

    await expect(page.getByText("No sales records found")).toBeVisible();
    await expect(page.getByText("Showing 0 records")).toBeVisible();

    await page.getByRole("button", { name: /clear filters/i }).click();
    await expect(page.getByText(/showing 1–10 of 24 records/i)).toBeVisible();
  });

  test("displays isolated error alert with retry on /api/v1/sales failure without breaking charts", async ({
    page,
  }) => {
    let shouldFail = true;
    await page.route("**/api/v1/sales**", (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/v1/sales" && shouldFail) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            error: {
              code: "INTERNAL_ERROR",
              message: "Sales table service temporarily unavailable.",
            },
          }),
        });
      }
      return route.continue();
    });

    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    // Charts remain intact and visible
    await expect(page.getByText("Rp 136,300,000")).toBeVisible();
    await expect(page.getByText("Monthly Revenue Trend")).toBeVisible();

    // Table shows isolated inline error alert
    const alert = page.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Sales table service temporarily unavailable.");

    // Retry recovers table
    shouldFail = false;
    await page.getByRole("button", { name: /retry/i }).click();
    await expect(page.getByRole("table", { name: /sales transactions/i })).toBeVisible();
    await expect(page.getByText(/showing 1–10 of 24 records/i)).toBeVisible();
  });
});
