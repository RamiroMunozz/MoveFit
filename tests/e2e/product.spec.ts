import { expect, test, type Locator, type Page } from "@playwright/test";

const NOTICE = "Catálogo de muestra: los productos y precios son ejemplos.";
const PROTEIN = "/productos/proteina-en-polvo";
const NOT_FOUND = "Página no encontrada";
// Id de variantes del catálogo de muestra.
const VANILLA_500 = "5a000000-0000-4000-8000-000000000001";
const VANILLA_1KG = "5a000000-0000-4000-8000-000000000002";
const CHOCOLATE_500 = "5a000000-0000-4000-8000-000000000003";
const CHOCOLATE_1KG = "5a000000-0000-4000-8000-000000000004";
const SHIRT_S_BLACK = "5a000000-0000-4000-8000-000000000007";
const SHIRT_S_BLUE = "5a000000-0000-4000-8000-000000000008";

// Precio y disponibilidad de la variante seleccionada, tal como se anuncian.
function status(page: Page) {
  return page.getByRole("status").locator("p");
}

test.describe("detalle de producto", () => {
  test("muestra el producto al abrir su URL directamente", async ({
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

  test("muestra la marca del producto", async ({ page }) => {
    await page.goto(PROTEIN);

    await expect(page.locator("h1 + p")).toHaveText("Marca: Velquira");
  });

  test("enlaza la subcategoría del producto", async ({ page }) => {
    await page.goto("/productos/calza");
    const links = page.getByRole("main").getByRole("navigation").getByRole("link");

    await expect(links).toHaveText([
      "Todos los productos",
      "Indumentaria",
      "Mujer",
    ]);
    await links.last().click();
    await expect(page).toHaveURL("/categorias/indumentaria/mujer");
  });

  // Guarda: sin subcategoría no queda un enlace vacío.
  test("sin subcategoría, enlaza solo su categoría", async ({ page }) => {
    await page.goto("/productos/remera");

    await expect(
      page.getByRole("main").getByRole("navigation").getByRole("listitem"),
    ).toHaveText(["Todos los productos", "Indumentaria"]);
  });

  test("sin marca, no muestra la etiqueta ni deja un hueco", async ({
    page,
  }) => {
    await page.goto("/productos/botella");
    const main = page.getByRole("main");

    await expect(main.getByRole("heading", { level: 1 })).toHaveText(
      "Botella de muestra",
    );
    await expect(main).not.toContainText("Marca:");
    // Tras el nombre sigue directamente el precio.
    await expect(main.locator("h1 + *")).toHaveAttribute("role", "status");
  });

  const INITIAL = [
    {
      case: "saltea una primera variante sin stock",
      path: "/productos/banda-elastica",
      expected: ["$ 7.500,00", "Disponible"],
    },
    {
      case: "mantiene la primera variante si ninguna está disponible",
      path: "/productos/calza",
      expected: ["$ 18.000,00", "Sin stock"],
    },
    {
      case: "muestra la variante pedida",
      path: `${PROTEIN}?variante=${CHOCOLATE_500}`,
      expected: ["$ 13.000,00", "Sin stock"],
    },
    {
      case: "ignora una variante desconocida",
      path: `${PROTEIN}?variante=no-existe`,
      expected: ["$ 12.500,50", "Disponible"],
    },
    {
      case: "ignora un parámetro de variante repetido",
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

  test("nunca muestra el precio de una variante inactiva", async ({ page }) => {
    await page.goto("/productos/remera");

    await expect(status(page)).toHaveText(["$ 9.000,00", "Disponible"]);
    await expect(page.locator("body")).not.toContainText("5.000,00");
    await expect(page.locator("body")).not.toContainText("Blanco");
  });

  test("sin opciones, no ofrece controles de selección", async ({ page }) => {
    await page.goto("/productos/botella");

    await expect(status(page)).toHaveText(["$ 8.000,00", "Disponible"]);
    await expect(page.getByRole("main").getByRole("group")).toHaveCount(0);
  });

  test("se llega desde su tarjeta en el listado", async ({ page }) => {
    await page.goto("/productos");
    await page.getByRole("link", { name: "Remera de muestra" }).click();

    await expect(page).toHaveURL("/productos/remera");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Remera de muestra",
    );
  });

  test("se llega al hacer clic en cualquier parte de su tarjeta", async ({ page }) => {
    await page.goto("/productos");
    await page
      .getByRole("img", { name: "Remera de muestra: vista de frente" })
      // El enlace extendido cubre la imagen, así que recibe el clic.
      .click({ force: true });

    await expect(page).toHaveURL("/productos/remera");
  });

  test("permite volver a su categoría", async ({ page }) => {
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
  test(`responde "no encontrada" al producto "${slug}"`, async ({ page }) => {
    const response = await page.goto(`/productos/${slug}`);

    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle(`${NOT_FOUND} | MoveFit`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NOT_FOUND);
    await expect(page.locator("body")).not.toContainText("Mochila");
  });
}

test("nunca envía la cantidad de stock al navegador", async ({ page }) => {
  const response = await page.goto(PROTEIN);

  expect(response?.status()).toBe(200);
  expect(await response?.text()).not.toContain("48271");
  expect(await page.content()).not.toContain("48271");
});

test("cabe en una pantalla de 360 px de ancho", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const response = await page.goto(PROTEIN);

  expect(response?.status()).toBe(200);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
});

// Un valor de una opción. Si no tiene stock, lo indica tras su nombre.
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
  throw new Error("No se llegó al destino con Tab.");
}

test.describe("selección de variantes", () => {
  test("actualiza el precio y la disponibilidad", async ({ page }) => {
    await page.goto(PROTEIN);

    // Una variante existente sin stock se puede seleccionar.
    await option(page, "Sabor", "Chocolate").click();
    await expect(status(page)).toHaveText(["$ 13.000,00", "Sin stock"]);

    await option(page, "Peso", "1 kg").click();
    await expect(status(page)).toHaveText(["$ 23.000,00", "Disponible"]);
    await expect(page).toHaveURL(`${PROTEIN}?variante=${CHOCOLATE_1KG}`);
  });

  test("no marca agotado un sabor mientras otro peso tenga stock", async ({
    page,
  }) => {
    await page.goto(PROTEIN);

    // Chocolate no tiene stock en 500 g, pero sí en 1 kg.
    await expect(
      page.getByRole("group", { name: "Sabor" }).getByRole("link"),
    ).toHaveText(["Vainilla", "Chocolate"]);

    await option(page, "Sabor", "Chocolate").click();
    await expect(
      page.getByRole("group", { name: "Peso" }).getByRole("link"),
    ).toHaveText(["500 g Sin stock", "1 kg"]);
  });

  test("nombra cada grupo e informa el estado de sus valores", async ({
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

  test("no permite una combinación faltante", async ({ page }) => {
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

  test("ajusta el segundo valor cuando es imposible", async ({ page }) => {
    await page.goto(`/productos/remera?variante=${SHIRT_S_BLUE}`);
    await expect(status(page)).toHaveText(["$ 9.500,00", "Sin stock"]);

    await option(page, "Talle", "M").click();

    await expect(status(page)).toHaveText(["$ 11.000,00", "Disponible"]);
    await expect(option(page, "Color", "Negro")).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("funciona con el teclado y mantiene visible el foco", async ({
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

    // La siguiente opción se alcanza desde donde quedó el foco.
    await tabTo(page, option(page, "Peso", "1 kg"));
    await page.keyboard.press("Enter");
    await expect(status(page)).toHaveText(["$ 23.000,00", "Disponible"]);
    await expect(option(page, "Peso", "1 kg")).toBeFocused();
  });

  test("mantiene montada la región de estado", async ({ page }) => {
    await page.goto(PROTEIN);
    const region = page.getByRole("status");
    await region.evaluate((node) => node.setAttribute("data-before", "true"));

    await option(page, "Sabor", "Chocolate").click();

    await expect(status(page)).toHaveText(["$ 13.000,00", "Sin stock"]);
    await expect(region).toHaveAttribute("data-before", "true");
  });

  test("no agrega las elecciones al historial", async ({ page }) => {
    await page.goto("/productos");
    await page.getByRole("link", { name: "Remera de muestra" }).click();
    await option(page, "Talle", "M").click();
    await expect(status(page)).toHaveText(["$ 11.000,00", "Disponible"]);

    await page.goBack();

    await expect(page).toHaveURL("/productos");
  });

  test("permite elegir valores cuando nada está disponible", async ({ page }) => {
    await page.goto("/productos/calza");

    await option(page, "Talle", "M").click();

    await expect(option(page, "Talle", "M")).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(status(page)).toHaveText(["$ 18.000,00", "Sin stock"]);
  });

  test("nunca recibe la cantidad de stock al navegar", async ({ page }) => {
    await page.goto(`${PROTEIN}?variante=${CHOCOLATE_500}`);
    const navigation = page.waitForResponse((response) =>
      response.url().includes(`variante=${VANILLA_500}`),
    );

    // Vainilla 500 g es la variante con 48271 unidades.
    await option(page, "Sabor", "Vainilla").click();
    const response = await navigation;

    expect(response.request().resourceType()).toBe("fetch");
    expect(await response.text()).not.toContain("48271");
  });
});

test.describe("sin JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("selecciona una variante", async ({ page }) => {
    await page.goto(PROTEIN);

    await option(page, "Sabor", "Chocolate").click();

    await expect(page).toHaveURL(`${PROTEIN}?variante=${CHOCOLATE_500}`);
    await expect(status(page)).toHaveText(["$ 13.000,00", "Sin stock"]);
  });
});

test.describe("con pantalla táctil de 360 px de ancho", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  async function expectNoHorizontalScroll(page: Page) {
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBeLessThanOrEqual(360);
  }

  test("va del inicio a una variante seleccionada", async ({ page }) => {
    await page.goto("/");
    await expectNoHorizontalScroll(page);
    await page
      .getByRole("main")
      .getByRole("link", { name: "Indumentaria", exact: true })
      .tap();
    await expect(page).toHaveURL("/categorias/indumentaria");
    await expectNoHorizontalScroll(page);
    await page.getByRole("link", { name: "Remera de muestra" }).tap();
    await option(page, "Talle", "M").tap();

    await expect(status(page)).toHaveText(["$ 11.000,00", "Disponible"]);
    await expectNoHorizontalScroll(page);
    const controls = await page.getByRole("main").getByRole("link").all();
    // Navegación, opciones y los tres controles de imagen.
    expect(controls).toHaveLength(9);
    for (const control of controls) {
      const box = await control.boundingBox();

      expect(box?.width).toBeGreaterThanOrEqual(24);
      expect(box?.height).toBeGreaterThanOrEqual(24);
    }
  });
});
