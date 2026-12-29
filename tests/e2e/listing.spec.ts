import { expect, test } from "@playwright/test";

const NOTICE = "Catálogo de muestra: los productos y precios son ejemplos.";

// Sample catalog order; the draft "Mochila de muestra" is not part of it.
const PUBLISHED = [
  { name: "Proteína en polvo de muestra", price: "Desde $ 12.500,50" },
  { name: "Barra de cereal de muestra", price: "$ 1.500,00" },
  // Its inactive variant is the cheapest, at $ 5.000,00.
  { name: "Remera de muestra", price: "Desde $ 9.000,00" },
  { name: "Calza de muestra", price: "$ 18.000,00" },
  { name: "Botella de muestra", price: "$ 8.000,00" },
  // The cheaper variant, at $ 6.000,00, is out of stock.
  { name: "Banda elástica de muestra", price: "$ 7.500,00" },
];

test.describe("product listing", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/productos");
  });

  test("is a titled Spanish page", async ({ page }) => {
    await expect(page.locator("html")).toHaveAttribute("lang", "es-AR");
    await expect(page).toHaveTitle("Productos | MoveFit");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Productos",
    );
  });

  test("lists the published products in order", async ({ page }) => {
    const names = page.getByRole("main").getByRole("heading", { level: 2 });

    await expect(names).toHaveText(PUBLISHED.map((product) => product.name));
    await expect(page.locator("body")).not.toContainText("Mochila");
  });

  test("shows a loaded image that identifies each product", async ({
    page,
  }) => {
    for (const { name } of PUBLISHED) {
      const image = page.getByRole("img", {
        name: `Imagen de muestra de ${name}`,
      });

      await image.scrollIntoViewIfNeeded();
      await expect(image).toBeVisible();
      await expect(image).toHaveJSProperty("complete", true);
      await expect(image).not.toHaveJSProperty("naturalWidth", 0);
    }
  });

  test("shows one listing price per product", async ({ page }) => {
    // Product entries only: the category navigation is also a list.
    const items = page
      .getByRole("main")
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { level: 2 }) });

    await expect(items).toHaveCount(PUBLISHED.length);
    for (const { name, price } of PUBLISHED) {
      const item = items.filter({ hasText: name });

      await expect(item.locator("p").filter({ hasText: "$" })).toHaveText(
        price,
      );
    }
    await expect(page.locator("body")).not.toContainText("5.000,00");
  });

  test('marks only the unavailable product "Sin stock"', async ({ page }) => {
    const soldOut = page
      .getByRole("main")
      .getByRole("listitem")
      .filter({ hasText: "Sin stock" });

    await expect(soldOut).toHaveCount(1);
    await expect(soldOut).toContainText("Calza de muestra");
  });

  test("shows the sample-data notice", async ({ page }) => {
    await expect(page.getByText(NOTICE)).toBeVisible();
  });
});

test("is rendered for each request", async ({ page }) => {
  const response = await page.goto("/productos");

  expect(response?.status()).toBe(200);
  expect(response?.headers()["cache-control"]).toContain("no-store");
});
