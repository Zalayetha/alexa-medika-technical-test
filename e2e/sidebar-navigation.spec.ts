import { expect, type Page, test } from "@playwright/test";

async function signIn(page: Page, email: string, password = "Password123!") {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe("Authenticated sidebar shell, RBAC navigation, and placeholder routes", () => {
  test("Superadmin sees all three sidebar items and can open both Coming Soon pages", async ({
    page,
  }) => {
    await signIn(page, "superadmin@alexamedika.com");

    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(page.getByText("Alexa Medika", { exact: true })).toBeVisible();
    await expect(page.getByText("superadmin@alexamedika.com", { exact: true })).toBeVisible();
    await expect(page.getByText("SU", { exact: true })).toBeVisible();

    await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Component Library" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "User Management" })).toBeVisible();

    // Navigate to Component Library
    await nav.getByRole("link", { name: "Component Library" }).click();
    await expect(page).toHaveURL(/\/component-library$/);
    await expect(page.getByRole("heading", { name: "Component Library" })).toBeVisible();
    await expect(page.getByText("Actions & Buttons")).toBeVisible();

    // Navigate to User Management
    await nav.getByRole("link", { name: "User Management" }).click();
    await expect(page).toHaveURL(/\/users$/);
    await expect(page.getByRole("heading", { name: "User Management" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Users" })).toBeVisible();

    // Return to Dashboard
    await nav.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("User 2 sees only Dashboard in sidebar and gets 403 Forbidden on direct unauthorized routes", async ({
    page,
  }) => {
    await signIn(page, "user2@alexamedika.com");

    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Component Library" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "User Management" })).toHaveCount(0);

    await page.goto("/component-library", { waitUntil: "networkidle" });
    await expect(page.getByText("403 Forbidden")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Access Denied" })).toBeVisible();
    await expect(page.getByText("Coming Soon")).toHaveCount(0);

    await page.goto("/users", { waitUntil: "networkidle" });
    await expect(page.getByText("403 Forbidden")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Access Denied" })).toBeVisible();
    await expect(page.getByText("Coming Soon")).toHaveCount(0);
  });

  test("User 3 sees only Dashboard in sidebar and gets 403 Forbidden on direct unauthorized routes", async ({
    page,
  }) => {
    await signIn(page, "user3@alexamedika.com");

    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Component Library" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "User Management" })).toHaveCount(0);

    await page.goto("/component-library", { waitUntil: "networkidle" });
    await expect(page.getByText("403 Forbidden")).toBeVisible();
    await expect(page.getByText("Coming Soon")).toHaveCount(0);

    await page.goto("/users", { waitUntil: "networkidle" });
    await expect(page.getByText("403 Forbidden")).toBeVisible();
    await expect(page.getByText("Coming Soon")).toHaveCount(0);
  });

  test("User 4 sees Dashboard and Component Library, can open Component Library, and gets 403 on /users", async ({
    page,
  }) => {
    await signIn(page, "user4@alexamedika.com");

    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Component Library" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "User Management" })).toHaveCount(0);

    await nav.getByRole("link", { name: "Component Library" }).click();
    await expect(page).toHaveURL(/\/component-library$/);
    await expect(page.getByRole("heading", { name: "Component Library" })).toBeVisible();
    await expect(page.getByText("Actions & Buttons")).toBeVisible();

    await page.goto("/users", { waitUntil: "networkidle" });
    await expect(page.getByText("403 Forbidden")).toBeVisible();
    await expect(page.getByText("Coming Soon")).toHaveCount(0);
  });

  test("Mobile viewport collapses sidebar into a toggleable drawer that closes on navigation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await signIn(page, "superadmin@alexamedika.com");

    await page.getByRole("button", { name: "Toggle Sidebar" }).click();
    const mobileDialog = page.getByRole("dialog");
    await expect(mobileDialog.getByText("Alexa Medika", { exact: true })).toBeVisible();
    await expect(mobileDialog.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(mobileDialog.getByRole("link", { name: "Component Library" })).toBeVisible();
    await expect(mobileDialog.getByRole("link", { name: "User Management" })).toBeVisible();

    await mobileDialog.getByRole("link", { name: "Component Library" }).click();
    await expect(page).toHaveURL(/\/component-library$/);
    await expect(mobileDialog).toHaveCount(0);
  });
});
