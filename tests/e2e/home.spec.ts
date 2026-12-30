import { expect, test } from "@playwright/test";

const SENTENCE = "Tienda de suplementos, indumentaria deportiva y accesorios.";
const NOTICE = "Catálogo de muestra: los productos y precios son ejemplos.";

const CATEGORIES = [
  { name: "Suplementos", path: "/categorias/suplementos" },
  { name: "Indumentaria", path: "/categorias/indumentaria" },
  { name: "Accesorios", path: "/categorias/accesorios" },
];

const ENTRIES = [
  { link: "Ver productos", path: "/productos", title: "Productos" },
  ...CATEGORIES.map(({ name, path }) => ({ link: name, path, title: name })),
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

  test("presenta la tienda en español con su marca", async ({ page }) => {
    await expect(page).toHaveTitle("MoveFit");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Todo para entrenar, en un solo lugar",
    );
    await expect(
      page.getByRole("banner").getByRole("link", { name: "MoveFit, inicio" }),
    ).toHaveAttribute("href", "/");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      SENTENCE,
    );
  });

  test("enlaza al listado y a las tres categorías", async ({ page }) => {
    const main = page.getByRole("main");
    for (const { link, path } of ENTRIES) {
      await expect(
        main.getByRole("link", { name: link, exact: true }),
      ).toHaveAttribute("href", path);
    }
    await expect(
      page.getByRole("navigation", { name: "Categorías" }).getByRole("link"),
    ).toHaveText(["Productos", ...CATEGORIES.map(({ name }) => name)]);
  });

  test("muestra los productos del catálogo en un carrusel", async ({
    page,
  }) => {
    const carrusel = page.getByRole("region", { name: "Productos" });

    await expect(carrusel.getByRole("heading", { level: 3 })).toHaveText([
      "Proteína en polvo de muestra",
      "Barra de cereal de muestra",
      "Remera de muestra",
      "Calza de muestra",
      "Botella de muestra",
      "Banda elástica de muestra",
    ]);
    await expect(page.locator("body")).not.toContainText("Mochila");
  });

  test("toma las fotos de la portada del catálogo", async ({ page }) => {
    await expect(
      page.getByRole("group", { name: "Productos destacados" }).getByRole("img"),
    ).toHaveCount(2);
  });

  test("muestra el aviso y el pie, sin carrito ni pedidos", async ({
    page,
  }) => {
    await expect(page.getByText(NOTICE)).toBeVisible();
    const pie = page.getByRole("contentinfo");
    for (const texto of [
      "Envíos gratis en San Rafael",
      "Envíos a todo el país",
      "Atención con cita previa",
      "@movefit_sr",
    ]) {
      await expect(pie).toContainText(texto);
    }
    await expect(page.locator("body")).not.toContainText(
      /carrito|pedido|whatsapp|combo|oferta/i,
    );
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
      await page
        .getByRole("main")
        .getByRole("link", { name: link, exact: true })
        .click();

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
