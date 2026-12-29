import { expect, test } from "@playwright/test";

const SENTENCE = "Tienda de suplementos, indumentaria deportiva y accesorios.";

const ENTRIES = [
  { link: "Ver todos los productos", path: "/productos", title: "Productos" },
  {
    link: "Suplementos",
    path: "/categorias/suplementos",
    title: "Suplementos",
  },
  {
    link: "Indumentaria",
    path: "/categorias/indumentaria",
    title: "Indumentaria",
  },
  { link: "Accesorios", path: "/categorias/accesorios", title: "Accesorios" },
];

test.describe("página de inicio", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("declara español de Argentina como idioma del documento", async ({
    page,
  }) => {
    await expect(page.locator("html")).toHaveAttribute("lang", "es-AR");
  });

  test("presenta la tienda en una frase en español", async ({ page }) => {
    await expect(page).toHaveTitle("MoveFit");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("MoveFit");
    await expect(page.getByText(SENTENCE)).toBeVisible();
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      SENTENCE,
    );
  });

  test("enlaza al listado y a las tres categorías", async ({ page }) => {
    const links = page.getByRole("link");

    await expect(links).toHaveText(ENTRIES.map((entry) => entry.link));
    for (const [index, { path }] of ENTRIES.entries()) {
      await expect(links.nth(index)).toHaveAttribute("href", path);
    }
  });

  test("no muestra precios, carrito ni aviso de muestra", async ({ page }) => {
    // Primero espera los enlaces del catálogo, así una página vacía no pasa.
    await expect(page.getByRole("link")).toHaveCount(ENTRIES.length);
    const body = page.locator("body");

    await expect(body).not.toContainText("$");
    await expect(body).not.toContainText(/carrito|pedido|whatsapp/i);
    await expect(body).not.toContainText("Catálogo de muestra");
  });

  test("no deja texto de plantilla ni de relleno", async ({ page }) => {
    await expect(page.locator("body")).not.toContainText(
      "Sitio en construcción",
    );
    await expect(page.locator("body")).not.toContainText("Hello world!");
    await expect(page).not.toHaveTitle(/Create Next App/);
  });

  for (const { link, path, title } of ENTRIES) {
    test(`lleva a ${path} al seguir un enlace`, async ({ page }) => {
      await page.getByRole("link", { name: link }).click();

      await expect(page).toHaveURL(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    });
  }
});

test.describe("en una pantalla de 360 px de ancho", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const path of ["/", "/productos", "/categorias/indumentaria"]) {
    test(`${path} no requiere desplazamiento horizontal`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width).toBeLessThanOrEqual(360);
    });
  }
});
