import { expect, test, type Page } from "@playwright/test";

const NOTICE = "Catálogo de muestra: los productos y precios son ejemplos.";

const CATEGORIES = [
  {
    name: "Suplementos",
    path: "/categorias/suplementos",
    products: ["Proteína en polvo de muestra", "Barra de cereal de muestra"],
  },
  {
    name: "Indumentaria",
    path: "/categorias/indumentaria",
    products: ["Remera de muestra", "Calza de muestra"],
  },
  {
    name: "Accesorios",
    path: "/categorias/accesorios",
    // El borrador "Mochila de muestra" pertenece aquí y debe seguir oculto.
    products: ["Botella de muestra", "Banda elástica de muestra"],
  },
];

const NAV = [
  { name: "Productos", path: "/productos" },
  ...CATEGORIES,
];

for (const category of CATEGORIES) {
  test(`muestra solo los productos de ${category.name}`, async ({ page }) => {
    const response = await page.goto(category.path);

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`${category.name} | MoveFit`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      category.name,
    );
    await expect(
      page.getByRole("main").getByRole("heading", { level: 2 }),
    ).toHaveText(category.products);
    await expect(page.getByText(NOTICE)).toBeVisible();
  });
}

for (const current of NAV) {
  test(`navega el catálogo desde ${current.path}`, async ({ page }) => {
    await page.goto(current.path);
    const nav = page.getByRole("navigation", { name: "Categorías" });

    await expect(nav.getByRole("link")).toHaveText(
      NAV.map((entry) => entry.name),
    );
    for (const { name, path } of NAV) {
      await expect(nav.getByRole("link", { name })).toHaveAttribute(
        "href",
        path,
      );
    }
    await expect(nav.locator('[aria-current="page"]')).toHaveText(current.name);
  });
}

for (const path of ["/categorias/calzado", "/no-existe"]) {
  test(`responde "no encontrada" en español a ${path}`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle("Página no encontrada | MoveFit");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Página no encontrada",
    );
    await expect(
      page.getByRole("link", { name: "Ver todos los productos" }),
    ).toHaveAttribute("href", "/productos");
  });
}

const INDUMENTARIA = "/categorias/indumentaria";
const MUJER = `${INDUMENTARIA}/mujer`;

function subcategorias(page: Page) {
  return page.getByRole("navigation", { name: "Secciones de Indumentaria" });
}

test.describe("subcategorías", () => {
  test("abre una subcategoría por su URL", async ({ page }) => {
    const response = await page.goto(MUJER);
    const main = page.getByRole("main");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Mujer - Indumentaria | MoveFit");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("Mujer");
    await expect(main.getByRole("heading", { level: 2 })).toHaveText([
      "Calza de muestra",
    ]);
    await expect(page.getByText(NOTICE)).toBeVisible();

    // La categoría superior queda marcada y enlazada; la página actual es la
    // subcategoría.
    const parent = page
      .getByRole("navigation", { name: "Categorías" })
      .getByRole("link", { name: "Indumentaria" });
    await expect(parent).toHaveAttribute("href", INDUMENTARIA);
    await expect(parent).toHaveAttribute("aria-current", "true");
    await expect(
      subcategorias(page).locator('[aria-current="page"]'),
    ).toHaveText("Mujer");
  });

  test("muestra un mensaje en una subcategoría sin productos", async ({
    page,
  }) => {
    const response = await page.goto(`${INDUMENTARIA}/hombre`);

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Hombre - Indumentaria | MoveFit");
    await expect(page.getByRole("main")).toContainText(
      "No hay productos para mostrar.",
    );
  });

  test("enlaza solo las subcategorías de la categoría actual", async ({
    page,
  }) => {
    await page.goto(INDUMENTARIA);
    const links = subcategorias(page).getByRole("link");

    await expect(links).toHaveText(["Mujer", "Hombre"]);
    await expect(links.first()).toHaveAttribute("href", MUJER);

    for (const path of ["/productos", "/categorias/accesorios"]) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1 }),
      ).toBeVisible();
      await expect(page.getByRole("navigation")).toHaveCount(1);
    }
  });

  for (const path of [
    `${INDUMENTARIA}/no-existe`,
    "/categorias/accesorios/mujer",
    "/categorias/mujer",
    "/categorias/no-existe/mujer",
  ]) {
    test(`responde "no encontrada" a ${path}`, async ({ page }) => {
      const response = await page.goto(path);

      expect(response?.status()).toBe(404);
      await expect(page).toHaveTitle("Página no encontrada | MoveFit");
    });
  }

  test.describe("en una pantalla de 375 px de ancho", () => {
    test.use({ viewport: { width: 375, height: 740 } });

    test("se llega con el teclado y se vuelve a la categoría", async ({
      page,
    }) => {
      await page.goto(INDUMENTARIA);
      const mujer = subcategorias(page).getByRole("link", { name: "Mujer" });
      for (let presses = 0; presses < 12; presses += 1) {
        await page.keyboard.press("Tab");
        if (await mujer.evaluate((node) => node === document.activeElement)) {
          break;
        }
      }
      await expect(mujer).toBeFocused();
      await expect(mujer).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(MUJER);

      const links = page.getByRole("navigation").getByRole("link");
      // El menú está cerrado: a la vista quedan las subcategorías.
      await expect(links).toHaveCount(2);
      for (const link of await links.all()) {
        expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width).toBeLessThanOrEqual(375);

      await page.getByRole("button", { name: "Menú" }).click();
      await page
        .getByRole("navigation", { name: "Categorías" })
        .getByRole("link", { name: "Indumentaria" })
        .click();
      await expect(page).toHaveURL(INDUMENTARIA);
    });
  });
});
