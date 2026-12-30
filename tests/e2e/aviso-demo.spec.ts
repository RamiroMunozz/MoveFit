import { spawnSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// El aviso sale de los datos guardados: se cambia con los comandos de la demo
// mientras la aplicación compilada se ejecuta.

const MUESTRA = "Catálogo de muestra: los productos y precios son ejemplos.";
const DEMO =
  "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados.";

function comando(...args: string[]) {
  const { status, stderr } = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/catalog/cli.ts", ...args],
    { encoding: "utf8" },
  );
  expect({ status, stderr }).toEqual({ status: 0, stderr: "" });
}

/** El catálogo ficticio, también si una prueba falló con la demo cargada. */
function volverALaMuestra() {
  comando("demo:remove");
  comando("seed");
}

async function esperarAviso(page: Page, texto: string, otro: string) {
  await expect(page.getByText(texto)).toBeVisible();
  await expect(page.getByText(otro)).toHaveCount(0);
}

const PAGINAS_DEMO = [
  "/productos",
  "/categorias/indumentaria",
  "/categorias/indumentaria/mujer",
  "/productos/remera-ejemplo",
];

test.afterAll(volverALaMuestra);

test("muestra el aviso de demostración solo mientras hay una demo", async ({
  page,
}) => {
  await page.goto("/productos");
  await esperarAviso(page, MUESTRA, DEMO);

  comando("demo:load", "scripts/catalog/ejemplo-demo/catalogo.json");
  await page.reload();
  await esperarAviso(page, DEMO, MUESTRA);

  for (const path of PAGINAS_DEMO) {
    const response = await page.goto(path);

    expect(response?.status()).toBe(200);
    await esperarAviso(page, DEMO, MUESTRA);
  }

  volverALaMuestra();
  await page.reload();

  // El producto demo ya no existe: el resto de las páginas vuelve a la muestra.
  for (const path of [
    "/productos",
    "/categorias/indumentaria",
    "/categorias/indumentaria/mujer",
    "/productos/remera",
  ]) {
    await page.goto(path);
    await esperarAviso(page, MUESTRA, DEMO);
  }
});
