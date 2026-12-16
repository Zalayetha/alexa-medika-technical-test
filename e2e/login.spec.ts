import { expect, test } from "@playwright/test";

test.describe("Login form submission, validation, and session persistence", () => {
  test("shows inline validation errors on empty or invalid input without calling the API", async ({
    page,
  }) => {
    let apiCalled = false;
    await page.route("**/api/v1/auth/login", (route) => {
      apiCalled = true;
      return route.continue();
    });

    await page.goto("/login", { waitUntil: "networkidle" });

    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();
    await expect(page.getByText(/password is required/i)).toBeVisible();
    expect(apiCalled).toBe(false);

    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();
    expect(apiCalled).toBe(false);
  });

  test("shows uniform alert on 401 invalid credentials", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });

    await page.getByLabel("Email").fill("superadmin@alexamedika.com");
    await page.getByLabel("Password").fill("WrongPassword!");
    await page.getByRole("button", { name: "Sign in" }).click();

    const alert = page.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Invalid email or password");
    await expect(page).toHaveURL(/\/login/);
  });

  test("shows clear error feedback on network failure", async ({ page }) => {
    await page.route("**/api/v1/auth/login", (route) => route.abort("failed"));
    await page.goto("/login", { waitUntil: "networkidle" });

    await page.getByLabel("Email").fill("superadmin@alexamedika.com");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign in" }).click();

    const alert = page.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/unable to reach/i);
  });

  test("logs in via Enter key with whitespace-padded email, persists across reload, and redirects away from /login", async ({
    page,
  }) => {
    await page.goto("/login", { waitUntil: "networkidle" });

    const emailInput = page.getByLabel("Email");
    const passwordInput = page.getByLabel("Password");
    await expect(emailInput).toHaveAttribute("type", "email");
    await expect(emailInput).toHaveAttribute("autocomplete", "email");
    await expect(passwordInput).toHaveAttribute("type", "password");
    await expect(passwordInput).toHaveAttribute("autocomplete", "current-password");

    await emailInput.fill("  superadmin@alexamedika.com  ");
    await passwordInput.fill("Password123!");
    await passwordInput.press("Enter");

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("superadmin@alexamedika.com", { exact: true })).toBeVisible();
    await expect(page.getByText("jakarta", { exact: true })).toBeVisible();
    await expect(page.getByText("surabaya", { exact: true })).toBeVisible();

    // Full reload proves SSR cookie forwarding preserves the session
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText("superadmin@alexamedika.com", { exact: true })).toBeVisible();

    // Authenticated reverse guard on /login
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("preserves safe redirect target after login for seeded user2", async ({ page }) => {
    await page.goto("/dashboard?tab=overview", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard%3Ftab%3Doverview/);

    await page.getByLabel("Email").fill("user2@alexamedika.com");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard\?tab=overview$/);
    await expect(page.getByText("user2@alexamedika.com", { exact: true })).toBeVisible();
    await expect(page.getByText("jakarta", { exact: true })).toBeVisible();
    await expect(page.getByText("Charts: Allowed")).toBeVisible();
    await expect(page.getByText("Table: Denied")).toBeVisible();
  });
});
