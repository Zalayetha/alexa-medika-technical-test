import { expect, test } from "@playwright/test";

test("unauthenticated root redirects to login and API health responds", async ({
  page,
  request,
}) => {
  const healthResponse = await request.get("http://localhost:3001/api/v1/health");
  expect(healthResponse.ok()).toBe(true);
  const healthBody = (await healthResponse.json()) as { status: string };
  expect(healthBody.status).toBe("ok");

  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { name: "Alexa Medika Dashboard" })).toBeVisible();
});
