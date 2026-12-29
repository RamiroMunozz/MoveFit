import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("declares Argentine Spanish as the document language", async ({
  page,
}) => {
  await expect(page.locator("html")).toHaveAttribute("lang", "es-AR");
});

test("shows the Spanish placeholder content", async ({ page }) => {
  await expect(page).toHaveTitle("MoveFit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("MoveFit");
  await expect(page.getByText("Sitio en construcción")).toBeVisible();
  await expect(page.getByRole("link")).toHaveCount(0);
});

test("leaves no scaffold default text", async ({ page }) => {
  await expect(page.locator("body")).not.toContainText("Hello world!");
  await expect(page).not.toHaveTitle(/Create Next App/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Sitio en construcción",
  );
});
