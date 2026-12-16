import { expect, type Page, test } from "@playwright/test";

async function signIn(page: Page, email: string, password = "Password123!") {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe("Component Library page (#25)", () => {
  test("unauthenticated visitors are redirected to /login", async ({ page }) => {
    await page.goto("/component-library", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login\?redirect=/);
  });

  test("User 2 and User 3 see Forbidden view on /component-library", async ({ page }) => {
    for (const email of ["user2@alexamedika.com", "user3@alexamedika.com"]) {
      await page.context().clearCookies();
      await signIn(page, email);
      await page.goto("/component-library", { waitUntil: "networkidle" });
      await expect(page.getByText("403 Forbidden")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Access Denied" })).toBeVisible();
      await expect(page.getByText("Actions & Buttons")).toHaveCount(0);
    }
  });

  test("User 4 can access /component-library and filter categories", async ({ page }) => {
    await signIn(page, "user4@alexamedika.com");
    await page.goto("/component-library", { waitUntil: "networkidle" });

    await expect(page.getByRole("heading", { name: "Component Library" })).toBeVisible();
    await expect(page.getByText("Actions & Buttons")).toBeVisible();
    await expect(page.getByText("Form Controls", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Feedback & Status", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Overlays & Menus", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Card & Charts")).toBeVisible();
    await expect(page.getByText("Data Table")).toBeVisible();

    const filterGroup = page.getByRole("group", { name: "Filter component categories" });
    await expect(filterGroup.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Filter to Actions only
    await filterGroup.getByRole("button", { name: "Actions" }).click();
    await expect(filterGroup.getByRole("button", { name: "Actions" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByText("Actions & Buttons")).toBeVisible();
    await expect(page.getByText("Data Table")).toHaveCount(0);

    // Filter to Data Display & Charts only
    await filterGroup.getByRole("button", { name: "Data Display & Charts" }).click();
    await expect(page.getByText("Card & Charts")).toBeVisible();
    await expect(page.getByText("Data Table")).toBeVisible();
    await expect(page.getByText("Actions & Buttons")).toHaveCount(0);

    // Restore All
    await filterGroup.getByRole("button", { name: "All" }).click();
    await expect(page.getByText("Actions & Buttons")).toBeVisible();
    await expect(page.getByText("Data Table")).toBeVisible();
  });

  test("Superadmin can interact with buttons, forms, overlays, data table, and charts", async ({
    page,
  }) => {
    await signIn(page, "superadmin@alexamedika.com");
    await page.goto("/component-library", { waitUntil: "networkidle" });

    // 1. Actions: interactive loading button
    const loadingBtn = page.getByRole("button", { name: "Click to Simulate Loading" });
    await loadingBtn.click();
    await expect(page.getByRole("button", { name: "Saving..." })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Click to Simulate Loading" })).toBeEnabled({
      timeout: 5000,
    });

    // 2. Form Controls: Input, Select, Checkbox
    const emailInput = page.getByLabel("Email Input");
    await emailInput.fill("viewer@alexamedika.com");
    await expect(emailInput).toHaveValue("viewer@alexamedika.com");

    await page.getByLabel("Office Select").click();
    await page.getByRole("option", { name: "Surabaya" }).click();
    await expect(page.getByLabel("Office Select")).toContainText("Surabaya");

    const componentsCheckbox = page.getByRole("checkbox", { name: "View Component Library" });
    await expect(componentsCheckbox).not.toBeChecked();
    await componentsCheckbox.click();
    await expect(componentsCheckbox).toBeChecked();

    await expect(page.getByRole("checkbox", { name: /Manage Users/ })).toBeDisabled();

    // 3. Overlays: Dialog & AlertDialog & Sheet & DropdownMenu
    await page.getByRole("button", { name: "Open Dialog" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit Office Assignment" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: "Delete Confirmation" }).click();
    const alertDialog = page.getByRole("alertdialog", { name: "Delete user?" });
    await expect(alertDialog).toBeVisible();
    await alertDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(alertDialog).toHaveCount(0);

    await page.getByRole("button", { name: "Open Sheet" }).click();
    const sheet = page.getByRole("dialog", { name: "Filter Drawer" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toHaveCount(0);

    await page.getByRole("button", { name: "Dropdown Menu" }).click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await menu.getByRole("menuitem", { name: "Edit" }).click();
    await expect(menu).toHaveCount(0);

    // 4. Data Display & Charts: AreaChart + BarChart + DataTable sort & pagination
    await expect(page.locator('[data-slot="chart"]')).toHaveCount(2);

    const sampleTable = page.getByRole("table", { name: "Sample medical orders table" });
    await expect(sampleTable).toBeVisible();
    await expect(page.getByText("Page 1 of 2 (5 sample rows)")).toBeVisible();

    // Sort by Invoice descending
    await sampleTable.getByRole("button", { name: "Invoice" }).click();
    await sampleTable.getByRole("button", { name: "Invoice" }).click();
    await expect(sampleTable.locator("tbody tr").first()).toContainText("INV-2026-005");

    // Paginate to page 2 and back
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Page 2 of 2 (5 sample rows)")).toBeVisible();
    await page.getByRole("button", { name: "Previous", exact: true }).click();
    await expect(page.getByText("Page 1 of 2 (5 sample rows)")).toBeVisible();
  });
});
