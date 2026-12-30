import { randomBytes } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { loadLocalEnv } from "../../scripts/catalog/env";
import { connect, replaceCatalog } from "../../scripts/catalog/store";

// Del catálogo de muestra: la remera tiene tres imágenes, la botella una y la
// calza ninguna.
const SHIRT = "/productos/remera";
const SHIRT_M_BLACK = "5a000000-0000-4000-8000-000000000009";
const ALTS = [
  "Remera de muestra: vista de frente",
  "Remera de muestra, imagen 2 de 3",
  "Remera de muestra: detalle de la tela",
];

const productImage = (page: Page) => page.getByRole("main").getByRole("img");

const control = (page: Page, position: number) =>
  page
    .getByRole("group", { name: "Imágenes" })
    .getByRole("link", { name: `Imagen ${position} de 3`, exact: true });

async function expectImage(page: Page, alt: string) {
  const image = productImage(page);

  await expect(image).toHaveAccessibleName(alt);
  await expect(image).toHaveJSProperty("complete", true);
  await expect(image).not.toHaveJSProperty("naturalWidth", 0);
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

test.describe("galería de imágenes", () => {
  test("muestra primero la primera imagen y ofrece las demás", async ({
    page,
  }) => {
    await page.goto(SHIRT);

    await expectImage(page, ALTS[0]!);
    await expect(
      page.getByRole("group", { name: "Imágenes" }).getByRole("link"),
    ).toHaveCount(3);
    await expect(control(page, 1)).toHaveAttribute("aria-current", "true");
    await expect(control(page, 2)).not.toHaveAttribute("aria-current");
  });

  test("al elegir otra imagen conserva la variante", async ({ page }) => {
    await page.goto(`${SHIRT}?variante=${SHIRT_M_BLACK}`);

    await control(page, 3).click();

    await expect(page).toHaveURL(`${SHIRT}?variante=${SHIRT_M_BLACK}&imagen=3`);
    await expectImage(page, ALTS[2]!);
    await expect(control(page, 3)).toHaveAttribute("aria-current", "true");
    await expect(control(page, 1)).not.toHaveAttribute("aria-current");
    await expect(page.getByRole("status")).toContainText("$ 11.000,00");
  });

  test("al elegir una opción conserva la imagen", async ({ page }) => {
    await page.goto(`${SHIRT}?imagen=2`);

    await page
      .getByRole("group", { name: "Talle" })
      .getByRole("link", { name: "M", exact: true })
      .click();

    await expect(page).toHaveURL(`${SHIRT}?variante=${SHIRT_M_BLACK}&imagen=2`);
    await expectImage(page, ALTS[1]!);
    await expect(page.getByRole("status")).toContainText("$ 11.000,00");
  });

  for (const [name, query] of [
    ["fuera de rango", "imagen=4"],
    ["cero", "imagen=0"],
    ["que no es un número", "imagen=abc"],
    ["que no es entero", "imagen=2.5"],
    ["repetido", "imagen=2&imagen=3"],
  ]) {
    test(`con un parámetro ${name} muestra la primera`, async ({ page }) => {
      const response = await page.goto(`${SHIRT}?${query}`);

      expect(response?.status()).toBe(200);
      await expectImage(page, ALTS[0]!);
      await expect(control(page, 1)).toHaveAttribute("aria-current", "true");
    });
  }

  test("funciona con el teclado y mantiene visible el foco", async ({
    page,
  }) => {
    await page.goto(SHIRT);
    const third = control(page, 3);

    await tabTo(page, third);
    await page.keyboard.press("Enter");

    await expectImage(page, ALTS[2]!);
    await expect(third).toHaveAttribute("aria-current", "true");
    await expect(third).toBeFocused();
    await expect(third).toHaveCSS("outline-style", "solid");
  });

  test("no agrega las elecciones al historial", async ({ page }) => {
    await page.goto("/productos");
    await page.getByRole("link", { name: "Remera de muestra" }).click();
    await control(page, 2).click();
    await expectImage(page, ALTS[1]!);

    await page.goBack();

    await expect(page).toHaveURL("/productos");
  });

  test("con una sola imagen la muestra sin controles", async ({ page }) => {
    await page.goto("/productos/botella");

    await expectImage(page, "Botella de muestra: vista de frente");
    await expect(page.getByRole("group", { name: "Imágenes" })).toHaveCount(0);
  });

  test("sin imágenes muestra el marcador de posición", async ({ page }) => {
    await page.goto("/productos/calza");

    await expectImage(page, "Imagen de muestra de Calza de muestra");
    await expect(productImage(page)).toHaveAttribute(
      "src",
      /placeholder-producto/,
    );
    await expect(page.getByRole("group", { name: "Imágenes" })).toHaveCount(0);
  });

  test.describe("sin JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("cambia de imagen", async ({ page }) => {
      await page.goto(SHIRT);

      await control(page, 2).click();

      await expect(page).toHaveURL(/imagen=2$/);
      await expect(productImage(page)).toHaveAccessibleName(ALTS[1]!);
    });
  });
});

test.describe("con un archivo de imagen faltante", () => {
  const missing = `sample/${randomBytes(32).toString("hex")}.png`;
  const alt = "Calza de muestra: archivo ausente";

  test.beforeAll(async () => {
    const sql = connect(loadLocalEnv().databaseUrl);
    try {
      await sql`
        insert into public.imagenes_producto
          (producto_id, ruta, texto_alternativo)
        select id, ${missing}, 'archivo ausente' from public.products
        where slug = 'calza'`;
    } finally {
      await sql.end();
    }
  });

  test.afterAll(async () => {
    const sql = connect(loadLocalEnv().databaseUrl);
    try {
      await replaceCatalog(sql, sampleCatalog);
    } finally {
      await sql.end();
    }
  });

  test("la página se sirve, con su texto alternativo", async ({ page }) => {
    const response = await page.goto("/productos/calza");

    expect(response?.status()).toBe(200);
    const image = productImage(page);
    await expect(image).toHaveAccessibleName(alt);
    await expect(image).toBeVisible();
    await expect(image).toHaveJSProperty("complete", true);
    await expect(image).toHaveJSProperty("naturalWidth", 0);
    // Se lee también en pantalla: next/image lo pinta transparente.
    await expect(image).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");

    // Sigue siendo utilizable.
    await page
      .getByRole("group", { name: "Talle" })
      .getByRole("link", { name: "M Sin stock" })
      .click();
    await expect(page.getByRole("status")).toContainText("Sin stock");
    await expect(page).toHaveURL(/variante=/);
  });

  test("el listado se sirve, con su texto alternativo", async ({ page }) => {
    const response = await page.goto("/productos");

    expect(response?.status()).toBe(200);
    await expect(page.getByRole("img", { name: alt })).toBeVisible();
  });
});
