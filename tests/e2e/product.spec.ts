import { expect, test, type Locator, type Page } from "@playwright/test";

const NOTICE = "Catálogo de muestra: los productos y precios son ejemplos.";
const PROTEIN = "/productos/proteina-en-polvo";
const NOT_FOUND = "Página no encontrada";
// Variant ids of the sample catalog.
const VANILLA_500 = "5a000000-0000-4000-8000-000000000001";
const VANILLA_1KG = "5a000000-0000-4000-8000-000000000002";
const CHOCOLATE_500 = "5a000000-0000-4000-8000-000000000003";
const CHOCOLATE_1KG = "5a000000-0000-4000-8000-000000000004";
const SHIRT_S_BLACK = "5a000000-0000-4000-8000-000000000007";
const SHIRT_S_BLUE = "5a000000-0000-4000-8000-000000000008";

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
      path: `${PROTEIN}?variante=${CHOCOLATE_500}`,
      expected: ["$ 13.000,00", "Sin stock"],
    },
    {
      case: "ignores an unknown variant",
      path: `${PROTEIN}?variante=no-existe`,
      expected: ["$ 12.500,50", "Disponible"],
    },
    {
      case: "ignores a repeated variant parameter",
      path: `${PROTEIN}?variante=${VANILLA_1KG}&variante=${CHOCOLATE_500}`,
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

// One value of an option. An out-of-stock value says so after its name.
function option(page: Page, group: string, value: string) {
  return page
    .getByRole("group", { name: group, exact: true })
    .getByRole("link", { name: new RegExp(`^${value}( Sin stock)?$`) });
}

async function tabTo(page: Page, target: Locator) {
  for (let presses = 0; presses < 20; presses += 1) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((node) => node === document.activeElement)) {
      return;
    }
  }
  throw new Error("The target was not reached with Tab.");
}

test.describe("variant selection", () => {
  test("updates the price and availability", async ({ page }) => {
    await page.goto(PROTEIN);

    // An existing variant without stock can be selected.
    await option(page, "Sabor", "Chocolate").click();
    await expect(status(page)).toHaveText(["$ 13.000,00", "Sin stock"]);

    await option(page, "Peso", "1 kg").click();
    await expect(status(page)).toHaveText(["$ 23.000,00", "Disponible"]);
    await expect(page).toHaveURL(`${PROTEIN}?variante=${CHOCOLATE_1KG}`);
  });

  test("does not call a flavor sold out while another weight has stock", async ({
    page,
  }) => {
    await page.goto(PROTEIN);

    // Chocolate has no stock in 500 g, but it does in 1 kg.
    await expect(
      page.getByRole("group", { name: "Sabor" }).getByRole("link"),
    ).toHaveText(["Vainilla", "Chocolate"]);

    await option(page, "Sabor", "Chocolate").click();
    await expect(
      page.getByRole("group", { name: "Peso" }).getByRole("link"),
    ).toHaveText(["500 g Sin stock", "1 kg"]);
  });

  test("names each group and reports the state of its values", async ({
    page,
  }) => {
    await page.goto("/productos/remera");

    await expect(
      page.getByRole("group", { name: "Talle" }).getByRole("link"),
    ).toHaveText(["S", "M"]);
    await expect(
      page.getByRole("group", { name: "Color" }).getByRole("link"),
    ).toHaveText(["Negro", "Azul Sin stock"]);
    await expect(option(page, "Talle", "S")).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(option(page, "Talle", "M")).not.toHaveAttribute(
      "aria-current",
    );
    await expect(option(page, "Color", "Azul")).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  test("does not allow a missing combination", async ({ page }) => {
    await page.goto("/productos/remera");
    await option(page, "Talle", "M").click();
    await expect(status(page)).toHaveText(["$ 11.000,00", "Disponible"]);

    const blue = option(page, "Color", "Azul");
    await expect(blue).toHaveAttribute("aria-disabled", "true");
    await expect(blue).not.toHaveAttribute("href");
    await expect(option(page, "Talle", "S")).toHaveAttribute(
      "href",
      `/productos/remera?variante=${SHIRT_S_BLACK}`,
    );
  });

  test("adjusts the second value when it is impossible", async ({ page }) => {
    await page.goto(`/productos/remera?variante=${SHIRT_S_BLUE}`);
    await expect(status(page)).toHaveText(["$ 9.500,00", "Sin stock"]);

    await option(page, "Talle", "M").click();

    await expect(status(page)).toHaveText(["$ 11.000,00", "Disponible"]);
    await expect(option(page, "Color", "Negro")).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("works with the keyboard and keeps the focus visible", async ({
    page,
  }) => {
    await page.goto(PROTEIN);
    const chocolate = option(page, "Sabor", "Chocolate");

    await tabTo(page, chocolate);
    await page.keyboard.press("Enter");

    await expect(status(page)).toHaveText(["$ 13.000,00", "Sin stock"]);
    await expect(chocolate).toHaveAttribute("aria-current", "true");
    await expect(chocolate).toBeFocused();
    await expect(chocolate).toHaveCSS("outline-style", "solid");

    // The next choice is reachable from where the focus stayed.
    await tabTo(page, option(page, "Peso", "1 kg"));
    await page.keyboard.press("Enter");
    await expect(status(page)).toHaveText(["$ 23.000,00", "Disponible"]);
    await expect(option(page, "Peso", "1 kg")).toBeFocused();
  });

  test("keeps the status region mounted", async ({ page }) => {
    await page.goto(PROTEIN);
    const region = page.getByRole("status");
    await region.evaluate((node) => node.setAttribute("data-before", "true"));

    await option(page, "Sabor", "Chocolate").click();

    await expect(status(page)).toHaveText(["$ 13.000,00", "Sin stock"]);
    await expect(region).toHaveAttribute("data-before", "true");
  });

  test("does not add choices to the history", async ({ page }) => {
    await page.goto("/productos");
    await page.getByRole("link", { name: "Remera de muestra" }).click();
    await option(page, "Talle", "M").click();
    await expect(status(page)).toHaveText(["$ 11.000,00", "Disponible"]);

    await page.goBack();

    await expect(page).toHaveURL("/productos");
  });

  test("allows choosing values when nothing is available", async ({ page }) => {
    await page.goto("/productos/calza");

    await option(page, "Talle", "M").click();

    await expect(option(page, "Talle", "M")).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(status(page)).toHaveText(["$ 18.000,00", "Sin stock"]);
  });

  test("never receives the stock quantity on navigation", async ({ page }) => {
    await page.goto(`${PROTEIN}?variante=${CHOCOLATE_500}`);
    const navigation = page.waitForResponse((response) =>
      response.url().includes(`variante=${VANILLA_500}`),
    );

    // Vainilla 500 g is the variant with 48271 units.
    await option(page, "Sabor", "Vainilla").click();
    const response = await navigation;

    expect(response.request().resourceType()).toBe("fetch");
    expect(await response.text()).not.toContain("48271");
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("selects a variant", async ({ page }) => {
    await page.goto(PROTEIN);

    await option(page, "Sabor", "Chocolate").click();

    await expect(page).toHaveURL(`${PROTEIN}?variante=${CHOCOLATE_500}`);
    await expect(status(page)).toHaveText(["$ 13.000,00", "Sin stock"]);
  });
});

test.describe("by touch on a 360 px wide screen", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  async function expectNoHorizontalScroll(page: Page) {
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBeLessThanOrEqual(360);
  }

  test("goes from home to a selected variant", async ({ page }) => {
    await page.goto("/");
    await expectNoHorizontalScroll(page);
    await page.getByRole("link", { name: "Indumentaria" }).tap();
    await expect(page).toHaveURL("/categorias/indumentaria");
    await expectNoHorizontalScroll(page);
    await page.getByRole("link", { name: "Remera de muestra" }).tap();
    await option(page, "Talle", "M").tap();

    await expect(status(page)).toHaveText(["$ 11.000,00", "Disponible"]);
    await expectNoHorizontalScroll(page);
    const controls = await page.getByRole("main").getByRole("link").all();
    expect(controls).toHaveLength(6);
    for (const control of controls) {
      const box = await control.boundingBox();

      expect(box?.width).toBeGreaterThanOrEqual(24);
      expect(box?.height).toBeGreaterThanOrEqual(24);
    }
  });
});
