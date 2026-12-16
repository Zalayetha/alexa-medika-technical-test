import { expect, type Page, test } from "@playwright/test";

async function signIn(page: Page, email: string, password = "Password123!") {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe("Logout action and post-logout session enforcement", () => {
  test("logs out from sidebar popover on /dashboard, clears session cookie, and blocks re-entry", async ({
    context,
    page,
  }) => {
    // 1. Sign in via /login
    await signIn(page, "superadmin@alexamedika.com");
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();

    const cookiesBeforeLogout = await context.cookies();
    expect(cookiesBeforeLogout.some((cookie) => cookie.name === "alexa_session")).toBe(true);

    // 2. Open user menu dropdown and click Logout
    await page.getByRole("button", { name: "User menu" }).click();
    const logoutItem = page.getByRole("menuitem", { name: "Logout" });
    await expect(logoutItem).toBeVisible();
    await logoutItem.click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Alexa Medika Dashboard" })).toBeVisible();

    const cookiesAfterLogout = await context.cookies();
    expect(cookiesAfterLogout.some((cookie) => cookie.name === "alexa_session")).toBe(false);

    // 3. Browser Back immediately after logout hits /dashboard guard and redirects back to /login
    await page.goBack();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toHaveCount(0);

    // 4. Direct navigation and reload to /dashboard redirect back to /login
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard/);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard/);
  });

  test("shows pending state while logout is in flight", async ({ page }) => {
    await signIn(page, "user2@alexamedika.com");

    await page.route("**/api/v1/auth/logout", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      await route.continue();
    });

    await page.getByRole("button", { name: "User menu" }).click();
    const logoutItem = page.getByRole("menuitem", { name: "Logout" });
    await expect(logoutItem).toBeVisible();
    await logoutItem.click();

    const pendingItem = page.getByRole("menuitem", { name: "Logging out..." });
    await expect(pendingItem).toBeVisible();
    await expect(pendingItem).toHaveAttribute("aria-disabled", "true");

    await expect(page).toHaveURL(/\/login$/);
  });
});
