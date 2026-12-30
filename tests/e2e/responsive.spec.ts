import { expect, test, type Page } from "@playwright/test";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { loadLocalEnv } from "../../scripts/catalog/env";
import { connect, replaceCatalog, type Sql } from "../../scripts/catalog/store";

// El sitio en teléfonos, tabletas y pantallas grandes.

const PANTALLAS = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 740, height: 360 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];

const PAGINAS = [
  "/",
  "/productos",
  "/categorias/indumentaria",
  "/categorias/indumentaria/mujer",
  "/productos/remera",
  "/no-existe",
  // La página de error, con el servidor sin base de datos.
  "http://127.0.0.1:3101/productos",
];

/** Lo que sobresale de la pantalla o de la caja que lo contiene. */
function cortados(page: Page) {
  return page.evaluate(() => {
    const ancho = document.documentElement.clientWidth;
    const fallas: string[] = [];
    if (document.documentElement.scrollWidth > ancho) fallas.push("página");
    for (const nodo of document.querySelectorAll<HTMLElement>(
      "h1, h2, h3, p, [data-precio], [data-inclinable] a",
    )) {
      // El carrusel se desliza y las cintas pasan de largo a propósito.
      if (nodo.closest(".carrusel, .cinta, .sr-only")) continue;
      const caja = nodo.getBoundingClientRect();
      if (caja.width === 0) continue;
      const padre = nodo.parentElement!.getBoundingClientRect();
      if (caja.right > Math.min(ancho, padre.right) + 1) {
        fallas.push(nodo.textContent!.slice(0, 40));
      } else if (nodo.scrollWidth > nodo.clientWidth + 1 && nodo.clientWidth) {
        fallas.push(nodo.textContent!.slice(0, 40));
      }
    }
    return fallas;
  });
}

for (const pantalla of PANTALLAS) {
  test(`nada se sale a ${pantalla.width}×${pantalla.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(pantalla);
    for (const path of PAGINAS) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await cortados(page), path).toEqual([]);
    }
  });
}

test.describe("con nombres largos y montos grandes", () => {
  let sql: Sql;

  test.beforeAll(async () => {
    sql = connect(loadLocalEnv().databaseUrl);
    await sql`
      update public.products
      set name = 'Remera Hipertranspirableultraelastica de entrenamiento intensivo'
      where slug = 'remera'`;
    await sql`
      update public.variants set price_centavos = 1234567890
      where product_id =
        (select id from public.products where slug = 'remera')`;
  });

  test.afterAll(async () => {
    await replaceCatalog(sql, sampleCatalog);
    await sql.end();
  });

  for (const width of [320, 768, 1024]) {
    test(`no se cortan a ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      for (const path of ["/productos", "/productos/remera", "/"]) {
        await page.goto(path);
        expect(await cortados(page), path).toEqual([]);
      }
    });
  }
});

const boton = (page: Page) => page.getByRole("button", { name: "Menú" });
const menu = (page: Page) =>
  page.getByRole("navigation", { name: "Categorías" });
const enlaceDelMenu = (page: Page, name: string) =>
  menu(page).getByRole("link", { name, exact: true });

async function abrir(page: Page) {
  await boton(page).click();
  await expect(enlaceDelMenu(page, "Productos")).toBeVisible();
}

async function esperarCerrado(page: Page) {
  await expect(menu(page)).toBeHidden();
  await expect(boton(page)).toHaveAttribute("aria-expanded", "false");
}

test.describe("menú del teléfono", () => {
  test.use({ viewport: { width: 390, height: 640 }, hasTouch: true });

  test("abre las categorías con sus subcategorías", async ({ page }) => {
    await page.goto("/");
    await expect(menu(page)).toBeHidden();
    await expect(boton(page)).toHaveAttribute("aria-expanded", "false");

    await abrir(page);

    await expect(boton(page)).toHaveAttribute("aria-expanded", "true");
    await expect(menu(page).getByRole("link")).toHaveText([
      "Productos",
      "Suplementos",
      "Indumentaria",
      "Mujer",
      "Hombre",
      "Accesorios",
    ]);
    await expect(enlaceDelMenu(page, "Productos")).toBeFocused();
    for (const control of [
      boton(page),
      ...(await menu(page).getByRole("link").all()),
    ]) {
      const caja = (await control.boundingBox())!;
      expect(caja.height).toBeGreaterThanOrEqual(44);
      expect(caja.width).toBeGreaterThanOrEqual(44);
    }
  });

  test("se cierra con Escape y devuelve el foco al botón", async ({ page }) => {
    await page.goto("/");
    await abrir(page);

    await page.keyboard.press("Escape");

    await esperarCerrado(page);
    await expect(boton(page)).toBeFocused();
  });

  test("se cierra al tocar afuera", async ({ page }) => {
    await page.goto("/");
    await abrir(page);

    await page.touchscreen.tap(200, 620);

    await esperarCerrado(page);
    await expect(page).toHaveURL("/");
  });

  test("se cierra al salir de él con el teclado", async ({ page }) => {
    await page.goto("/");
    await abrir(page);
    await enlaceDelMenu(page, "Accesorios").focus();

    await page.keyboard.press("Tab");

    await esperarCerrado(page);
  });

  test("se cierra al navegar y marca la página actual", async ({ page }) => {
    await page.goto("/");
    await abrir(page);

    await enlaceDelMenu(page, "Mujer").tap();

    await expect(page).toHaveURL("/categorias/indumentaria/mujer");
    await esperarCerrado(page);
    await abrir(page);
    await expect(menu(page).locator('[aria-current="page"]')).toHaveText(
      "Mujer",
    );
  });

  test("no deja desplazar el fondo mientras está abierto", async ({ page }) => {
    await page.goto("/");
    await abrir(page);

    await page.mouse.move(200, 620);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(300);

    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("el encabezado queda fijo y compacto", async ({ page }) => {
    await page.goto("/productos");

    await page.mouse.wheel(0, 600);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(300);

    const caja = (await page.getByRole("banner").boundingBox())!;
    expect(caja.y).toBe(0);
    expect(caja.height).toBeLessThanOrEqual(60);
  });

  test.describe("sin JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("sigue permitiendo navegar", async ({ page }) => {
      await page.goto("/");

      await boton(page).click();
      await enlaceDelMenu(page, "Accesorios").click();

      await expect(page).toHaveURL("/categorias/accesorios");
    });
  });
});

test("en escritorio el menú está a la vista, sin botón", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");

  await expect(boton(page)).toBeHidden();
  await expect(menu(page).getByRole("link")).toHaveText([
    "Productos",
    "Suplementos",
    "Indumentaria",
    "Accesorios",
  ]);
});

test("el logo del pie es proporcionado", async ({ page }) => {
  await page.goto("/");
  const logo = page.getByRole("contentinfo").getByRole("img", {
    name: "MoveFit",
  });

  expect((await logo.boundingBox())!.width).toBeLessThanOrEqual(160);
});

test("todas las tarjetas de categoría tienen subtítulo", async ({ page }) => {
  await page.goto("/");
  const tarjetas = page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { level: 3 }) })
    .filter({ hasNot: page.locator("[data-precio]") });

  await expect(tarjetas.locator("p")).toHaveText([
    "2 productos",
    "Mujer y Hombre",
    "2 productos",
  ]);
});

for (const width of [320, 640, 768, 1024]) {
  test(`los nombres de categoría no se parten a ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");

    for (const name of ["Suplementos", "Indumentaria", "Accesorios"]) {
      const titulo = page.getByRole("heading", { level: 3, name, exact: true });
      const lineas = await titulo.evaluate(
        (nodo) =>
          nodo.getBoundingClientRect().height /
          parseFloat(getComputedStyle(nodo).lineHeight),
      );
      expect(Math.round(lineas), name).toBe(1);
    }
  });
}

test("el pie queda abajo aunque la página sea corta", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/productos/botella");

  const pie = (await page.getByRole("contentinfo").boundingBox())!;

  expect(Math.round(pie.y + pie.height)).toBeGreaterThanOrEqual(1024);
});
