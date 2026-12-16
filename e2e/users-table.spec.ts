import { expect, type Page, test } from "@playwright/test";

const API_BASE_URL = "http://localhost:3001";

async function loginAs(page: Page, email: string, password = "Password123!") {
  const response = await page.request.post(`${API_BASE_URL}/api/v1/auth/login`, {
    data: { email, password },
  });
  expect(response.ok()).toBe(true);
}

test.describe("User Management Data Table (/users)", () => {
  test.describe.configure({ mode: "serial" });
  test("redirects unauthenticated visitors on /users to /login", async ({ page }) => {
    await page.goto("/users", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login/);
  });

  test("renders Forbidden view for Users 2, 3, and 4 without calling GET /api/v1/users", async ({
    page,
  }) => {
    const unauthorizedEmails = [
      "user2@alexamedika.com",
      "user3@alexamedika.com",
      "user4@alexamedika.com",
    ];

    let usersRequests = 0;
    await page.route("**/api/v1/users**", (route) => {
      usersRequests += 1;
      return route.continue();
    });

    for (const email of unauthorizedEmails) {
      await loginAs(page, email);
      await page.goto("/users", { waitUntil: "networkidle" });

      await expect(page.getByText("403 Forbidden")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Access Denied" })).toBeVisible();
      await expect(page.getByRole("table", { name: "Users" })).toHaveCount(0);
    }

    expect(usersRequests).toBe(0);
  });

  test("Superadmin sees all seeded users with You badge, offices, and active permissions", async ({
    page,
  }) => {
    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/users", { waitUntil: "networkidle" });

    await expect(page.getByRole("heading", { name: "User Management" })).toBeVisible();
    const table = page.getByRole("table", { name: "Users" });
    await expect(table).toBeVisible();

    const rows = table.locator("tbody tr");
    await expect(rows).toHaveCount(4);
    await expect(page.getByText("Showing 1–4 of 4 users")).toBeVisible();
    await expect(page.getByText("Page 1 of 1")).toBeVisible();

    // Superadmin row shows email, "You" badge, both offices, and all 4 permissions
    const superadminRow = rows.nth(0);
    await expect(superadminRow).toContainText("superadmin@alexamedika.com");
    await expect(superadminRow.getByText("You", { exact: true })).toBeVisible();
    await expect(superadminRow).toContainText("Jakarta");
    await expect(superadminRow).toContainText("Surabaya");
    await expect(superadminRow).toContainText("Charts");
    await expect(superadminRow).toContainText("Table");
    await expect(superadminRow).toContainText("Components");
    await expect(superadminRow).toContainText("Users");

    // User 2 row: Jakarta only, Charts only
    const user2Row = rows.nth(1);
    await expect(user2Row).toContainText("user2@alexamedika.com");
    await expect(user2Row).toContainText("Jakarta");
    await expect(user2Row).not.toContainText("Surabaya");
    await expect(user2Row).toContainText("Charts");
    await expect(user2Row).not.toContainText("Table");

    // User 3 row: Surabaya only, Table only
    const user3Row = rows.nth(2);
    await expect(user3Row).toContainText("user3@alexamedika.com");
    await expect(user3Row).toContainText("Surabaya");
    await expect(user3Row).not.toContainText("Jakarta");
    await expect(user3Row).toContainText("Table");
    await expect(user3Row).not.toContainText("Charts");
  });

  test("supports debounced email search, office filter, empty state clear, and server-side pagination", async ({
    page,
  }) => {
    await loginAs(page, "superadmin@alexamedika.com");

    // Create 7 temporary users so total = 11 (2 pages at pageSize 10)
    const createdIds: string[] = [];
    const runId = Date.now();
    try {
      for (let i = 1; i <= 7; i += 1) {
        const res = await page.request.post(`${API_BASE_URL}/api/v1/users`, {
          data: {
            email: `e2e.page.${runId}.${i}@test.alexamedika.local`,
            password: "Password123!",
            permissions: { canViewCharts: true },
            offices: i % 2 === 0 ? ["surabaya"] : ["jakarta"],
          },
        });
        expect(res.status()).toBe(201);
        const body = (await res.json()) as { user: { id: string } };
        createdIds.push(body.user.id);
      }

      await page.goto("/users", { waitUntil: "networkidle" });

      const table = page.getByRole("table", { name: "Users" });
      const rows = table.locator("tbody tr");
      const nextButton = page.getByRole("button", { name: /^next$/i });
      const prevButton = page.getByRole("button", { name: /^previous$/i });

      await expect(rows).toHaveCount(10);
      await expect(page.getByText("Showing 1–10 of 11 users")).toBeVisible();
      await expect(page.getByText("Page 1 of 2")).toBeVisible();
      await expect(prevButton).toBeDisabled();
      await expect(nextButton).toBeEnabled();

      // Go to page 2
      await nextButton.click();
      await expect(page.getByText("Showing 11–11 of 11 users")).toBeVisible();
      await expect(page.getByText("Page 2 of 2")).toBeVisible();
      await expect(rows).toHaveCount(1);
      await expect(nextButton).toBeDisabled();

      // Debounced search resets to page 1
      const searchInput = page.getByRole("searchbox", { name: /search users/i });
      await searchInput.fill("USER3");
      await expect(page.getByText("Showing 1–1 of 1 users")).toBeVisible();
      await expect(page.getByText("Page 1 of 1")).toBeVisible();
      await expect(rows).toHaveCount(1);
      await expect(rows.first()).toContainText("user3@alexamedika.com");

      // Unmatched search shows empty state + Clear filters recovers
      await searchInput.fill("no-such-user-xyz");
      await expect(page.getByText("No users found")).toBeVisible();
      await expect(page.getByText("Showing 0 users")).toBeVisible();
      await page.getByRole("button", { name: /clear filters/i }).click();
      await expect(page.getByText("Showing 1–10 of 11 users")).toBeVisible();

      // Navigate to page 2, then filter by office = Surabaya -> resets to page 1
      await nextButton.click();
      await expect(page.getByText("Page 2 of 2")).toBeVisible();

      const officeFilter = page.getByRole("combobox", { name: /filter by office/i });
      await officeFilter.click();
      await page.getByRole("option", { name: "Surabaya" }).click();
      // 3 seeded Surabaya users (Superadmin, User 3, User 4) + 3 even temp users = 6
      await expect(page.getByText("Showing 1–6 of 6 users")).toBeVisible();
      await expect(page.getByText("Page 1 of 1")).toBeVisible();
      await expect(table.locator("tbody")).not.toContainText("user2@alexamedika.com");

      // Reset office to All Offices and increase Rows per page to 25 -> all 11 on page 1
      await officeFilter.click();
      await page.getByRole("option", { name: "All Offices" }).click();
      await expect(page.getByText("Showing 1–10 of 11 users")).toBeVisible();

      const pageSizeSelect = page.getByRole("combobox", { name: /rows per page/i });
      await pageSizeSelect.click();
      await page.getByRole("option", { name: "25" }).click();
      await expect(page.getByText("Showing 1–11 of 11 users")).toBeVisible();
      await expect(page.getByText("Page 1 of 1")).toBeVisible();
      await expect(rows).toHaveCount(11);
    } finally {
      for (const id of createdIds) {
        await page.request.delete(`${API_BASE_URL}/api/v1/users/${id}`);
      }
    }
  });

  test("shows inline error alert with Retry on fetch failure and redirects on 401", async ({
    page,
  }) => {
    let shouldFail = true;
    await page.route("**/api/v1/users**", (route) => {
      if (shouldFail) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            error: {
              code: "INTERNAL_ERROR",
              message: "Users service temporarily unavailable.",
            },
          }),
        });
      }
      return route.continue();
    });

    await loginAs(page, "superadmin@alexamedika.com");
    await page.goto("/users", { waitUntil: "networkidle" });

    const alert = page.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Users service temporarily unavailable.");

    // Retry recovers
    shouldFail = false;
    await page.getByRole("button", { name: /retry/i }).click();
    await expect(page.getByRole("table", { name: "Users" })).toBeVisible();
    await expect(page.getByText("Showing 1–4 of 4 users")).toBeVisible();

    // Clearing session cookie causes real 401 on subsequent fetch and redirects to /login
    await page.context().clearCookies();
    await page.getByRole("searchbox", { name: /search users/i }).fill("superadmin");
    await expect(page).toHaveURL(/\/login/);
  });
});
