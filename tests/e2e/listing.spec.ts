import { expect, test } from "@playwright/test";

const NOTICE = "Catálogo de muestra: los productos y precios son ejemplos.";

// El texto de la primera imagen; los demás muestran el marcador de posición.
const ALTS: Record<string, string> = {
  "Remera de muestra": "Remera de muestra: vista de frente",
  "Botella de muestra": "Botella de muestra: vista de frente",
};

// Orden del catálogo de muestra; el borrador "Mochila de muestra" no figura.
const PUBLISHED = [
  { name: "Proteína en polvo de muestra", price: "Desde $ 12.500,50" },
  { name: "Barra de cereal de muestra", price: "$ 1.500,00" },
  // Su variante inactiva es la más barata, a $ 5.000,00.
  { name: "Remera de muestra", price: "Desde $ 9.000,00" },
  { name: "Calza de muestra", price: "$ 18.000,00" },
  { name: "Botella de muestra", price: "$ 8.000,00" },
  // La variante más barata, a $ 6.000,00, no tiene stock.
  { name: "Banda elástica de muestra", price: "$ 7.500,00" },
];

test.describe("listado de productos", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/productos");
  });

  test("es una página en español con título", async ({ page }) => {
    await expect(page.locator("html")).toHaveAttribute("lang", "es-AR");
    await expect(page).toHaveTitle("Productos | MoveFit");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Productos",
    );
  });

  test("lista los productos publicados en orden", async ({ page }) => {
    const names = page.getByRole("main").getByRole("heading", { level: 2 });

    await expect(names).toHaveText(PUBLISHED.map((product) => product.name));
    await expect(page.locator("body")).not.toContainText("Mochila");
  });

  test("muestra una imagen cargada que identifica cada producto", async ({
    page,
  }) => {
    for (const { name } of PUBLISHED) {
      const image = page.getByRole("img", {
        name: ALTS[name] ?? `Imagen de muestra de ${name}`,
        exact: true,
      });

      await image.scrollIntoViewIfNeeded();
      await expect(image).toBeVisible();
      await expect(image).toHaveJSProperty("complete", true);
      await expect(image).not.toHaveJSProperty("naturalWidth", 0);
    }
  });

  test("muestra un precio de listado por producto", async ({ page }) => {
    // Solo productos: la navegación de categorías también es una lista.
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

  test("muestra la marca, y nada en su lugar cuando no hay", async ({
    page,
  }) => {
    const item = (name: string) =>
      page.getByRole("main").getByRole("listitem").filter({ hasText: name });

    // Los párrafos completos de la tarjeta: sin marca no queda uno vacío.
    await expect(item("Remera de muestra").locator("p")).toHaveText([
      "Marca: Zolvenda",
      "Desde $ 9.000,00",
    ]);
    await expect(item("Botella de muestra").locator("p")).toHaveText([
      "$ 8.000,00",
    ]);
  });

  test('marca "Sin stock" solo en el producto no disponible', async ({ page }) => {
    const soldOut = page
      .getByRole("main")
      .getByRole("listitem")
      .filter({ hasText: "Sin stock" });

    await expect(soldOut).toHaveCount(1);
    await expect(soldOut).toContainText("Calza de muestra");
  });

  test("muestra el aviso de datos de muestra", async ({ page }) => {
    await expect(page.getByText(NOTICE)).toBeVisible();
  });
});

test("se renderiza en cada solicitud", async ({ page }) => {
  const response = await page.goto("/productos");

  expect(response?.status()).toBe(200);
  expect(response?.headers()["cache-control"]).toContain("no-store");
});
