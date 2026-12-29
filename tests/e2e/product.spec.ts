import { expect, test, type Page } from "@playwright/test";

const NOTICE = "Catálogo de muestra: los productos y precios son ejemplos.";
const PROTEIN = "/productos/proteina-en-polvo";
const NOT_FOUND = "Página no encontrada";

// Price and availability of the selected variant, as announced.
function status(page: Page) {
  return page.getByRole("status").locator("p");
}

test.describe("product detail", () => {
  test("shows the product when its URL is opened directly", async ({
    page,
  }) => {
    const response = await page.goto(PROTEIN);
    const main = page.getByRole("main");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Proteína en polvo de muestra | MoveFit");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(
      "Proteína en polvo de muestra",
    );
    await expect(main).toContainText("polvo en envase, con opciones de sabor");
    await expect(
      main.getByRole("img", {
        name: "Imagen de muestra de Proteína en polvo de muestra",
      }),
    ).toBeVisible();
    await expect(
      main.getByRole("link", { name: "Suplementos" }),
    ).toHaveAttribute("href", "/categorias/suplementos");
    await expect(
      main.getByRole("link", { name: "Todos los productos" }),
    ).toHaveAttribute("href", "/productos");
    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(status(page)).toHaveText(["$ 12.500,50", "Disponible"]);
    await expect(main).not.toContainText("Desde");
  });

  const INITIAL = [
    {
      case: "skips an out-of-stock first variant",
      path: "/productos/banda-elastica",
      expected: ["$ 7.500,00", "Disponible"],
    },
    {
      case: "keeps the first variant when none is available",
      path: "/productos/calza",
      expected: ["$ 18.000,00", "Sin stock"],
    },
    {
      case: "shows the requested variant",
      path: `${PROTEIN}?variante=proteina-chocolate-500g`,
      expected: ["$ 13.000,00", "Sin stock"],
    },
    {
      case: "ignores an unknown variant",
      path: `${PROTEIN}?variante=no-existe`,
      expected: ["$ 12.500,50", "Disponible"],
    },
    {
      case: "ignores a repeated variant parameter",
      path: `${PROTEIN}?variante=proteina-vainilla-1kg&variante=proteina-chocolate-500g`,
      expected: ["$ 12.500,50", "Disponible"],
    },
  ];

  for (const { case: name, path, expected } of INITIAL) {
    test(name, async ({ page }) => {
      const response = await page.goto(path);

      expect(response?.status()).toBe(200);
      await expect(status(page)).toHaveText(expected);
    });
  }

  test("never shows the price of an inactive variant", async ({ page }) => {
    await page.goto("/productos/remera");

    await expect(status(page)).toHaveText(["$ 9.000,00", "Disponible"]);
    await expect(page.locator("body")).not.toContainText("5.000,00");
    await expect(page.locator("body")).not.toContainText("Blanco");
  });

  test("offers no selection control without options", async ({ page }) => {
    await page.goto("/productos/botella");

    await expect(status(page)).toHaveText(["$ 8.000,00", "Disponible"]);
    await expect(page.getByRole("main").getByRole("group")).toHaveCount(0);
  });

  test("is reached from its card in the listing", async ({ page }) => {
    await page.goto("/productos");
    await page.getByRole("link", { name: "Remera de muestra" }).click();

    await expect(page).toHaveURL("/productos/remera");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Remera de muestra",
    );
  });

  test("is reached by clicking anywhere on its card", async ({ page }) => {
    await page.goto("/productos");
    await page
      .getByRole("img", { name: "Imagen de muestra de Remera de muestra" })
      // The stretched link covers the image, so it receives the click.
      .click({ force: true });

    await expect(page).toHaveURL("/productos/remera");
  });

  test("leads back to its category", async ({ page }) => {
    await page.goto(PROTEIN);
    await page
      .getByRole("main")
      .getByRole("link", { name: "Suplementos" })
      .click();

    await expect(page).toHaveURL("/categorias/suplementos");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Suplementos",
    );
  });
});

for (const slug of ["no-existe", "mochila"]) {
  test(`responds not found to the product "${slug}"`, async ({ page }) => {
    const response = await page.goto(`/productos/${slug}`);

    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle(`${NOT_FOUND} | MoveFit`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NOT_FOUND);
    await expect(page.locator("body")).not.toContainText("Mochila");
  });
}

test("never sends the stock quantity to the browser", async ({ page }) => {
  const response = await page.goto(PROTEIN);

  expect(response?.status()).toBe(200);
  expect(await response?.text()).not.toContain("48271");
  expect(await page.content()).not.toContain("48271");
});

test("fits a 360 px wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const response = await page.goto(PROTEIN);

  expect(response?.status()).toBe(200);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
});
