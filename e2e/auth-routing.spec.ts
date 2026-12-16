import { expect, type Page, test } from "@playwright/test";

const API_BASE_URL = "http://localhost:3001";

async function loginAs(page: Page, email: string, password = "Password123!") {
  const response = await page.request.post(`${API_BASE_URL}/api/v1/auth/login`, {
    data: { email, password },
  });
  expect(response.ok()).toBe(true);
}

test.describe("SSR auth guard and /login <-> /dashboard routing shell", () => {
  test("unauthenticated request to /dashboard redirects server-side to /login with redirect param", async ({
    request,
    page,
  }) => {
    const ssrResponse = await request.get("/dashboard", { maxRedirects: 0 });
    expect(ssrResponse.status()).toBeGreaterThanOrEqual(300);
    expect(ssrResponse.status()).toBeLessThan(400);

    const location = ssrResponse.headers().location;
    expect(location).toBeTruthy();
    const redirectUrl = new URL(location, "http://localhost:3000");
    expect(redirectUrl.pathname).toBe("/login");
    expect(redirectUrl.searchParams.get("redirect")).toBe("/dashboard");

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard/);
    await expect(page.getByRole("heading", { name: "Alexa Medika Dashboard" })).toBeVisible();
  });

  test("authenticated user is redirected from / and /login to /dashboard and sees hydrated UserSummary", async ({
    page,
  }) => {
    await loginAs(page, "superadmin@alexamedika.com");

    // Root route redirects to /dashboard
    await page.goto("/");
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("superadmin@alexamedika.com", { exact: true })).toBeVisible();
    await expect(page.getByText("jakarta", { exact: true })).toBeVisible();
    await expect(page.getByText("surabaya", { exact: true })).toBeVisible();
    await expect(page.getByText("Charts")).toBeVisible();
    await expect(page.getByText("Table")).toBeVisible();
    await expect(page.getByText("Component Library: Allowed")).toBeVisible();
    await expect(page.getByText("User Management: Allowed")).toBeVisible();

    // Reverse guard: visiting /login while authenticated redirects to /dashboard
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("authenticated /login preserves safe relative redirects and sanitizes unsafe ones", async ({
    page,
  }) => {
    await loginAs(page, "user2@alexamedika.com");

    await page.goto("/login?redirect=%2Fdashboard%3Ftab%3Doverview");
    await expect(page).toHaveURL(/\/dashboard\?tab=overview$/);

    await page.goto("/login?redirect=https://evil.com/phish");
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/login?redirect=//evil.com/phish");
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/login?redirect=/\\evil.com/phish");
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
