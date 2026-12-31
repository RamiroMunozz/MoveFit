import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { guardarCuenta } from "../../scripts/catalog/cuenta";
import { leerEntornoDePruebas } from "../../scripts/catalog/env";
import { connect } from "../../scripts/catalog/store";

// El ingreso, la salida y el marco del panel, con cuentas reales del entorno de
// pruebas.

const RECHAZO = "El correo o la contraseña no son correctos.";

const contrasena: string = randomUUID();
const dueno = `test-fixture-${randomUUID()}@example.com`;
const otra = `test-fixture-${randomUUID()}@example.com`;

function herramientas() {
  const env = leerEntornoDePruebas();
  return {
    env,
    sql: connect(env.databaseUrl),
    admin: createClient(env.supabaseUrl, env.secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.admin,
  };
}

test.beforeAll(async () => {
  const { env, sql, admin } = herramientas();
  try {
    await sql`delete from private.administradores`;
    await guardarCuenta(env, { correo: dueno, contrasena });
    const { error } = await admin.createUser({
      email: otra,
      password: contrasena,
      email_confirm: true,
    });
    if (error) throw error;
  } finally {
    await sql.end();
  }
});

test.afterAll(async () => {
  const { sql, admin } = herramientas();
  try {
    await sql`delete from private.administradores`;
    const cuentas = await sql`
      select id from auth.users where email in ${sql([dueno, otra])}`;
    for (const { id } of cuentas) await admin.deleteUser(id);
  } finally {
    await sql.end();
  }
});

const navegacion = (page: Page) =>
  page.getByRole("navigation", { name: "Secciones del panel" });
const accesos = (page: Page) =>
  page.getByRole("navigation", { name: "Accesos rápidos" });
const titulo = (page: Page) =>
  page.getByRole("heading", { level: 1, name: "Productos" });

async function ingresar(page: Page, correo = dueno, clave = contrasena) {
  await page.goto("/panel/ingresar");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña").fill(clave);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

async function sinDesplazamientoHorizontal(page: Page) {
  const sobrante = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(sobrante).toBeLessThanOrEqual(0);
}

/** Todo control visible mide al menos 44 px de alto. */
async function controlesComodos(page: Page) {
  const altos = await page
    .locator("a:visible, button:visible, input:visible")
    .evaluateAll((nodos) =>
      nodos.map((nodo) => nodo.getBoundingClientRect().height),
    );
  expect(altos.length).toBeGreaterThan(0);
  expect(Math.min(...altos)).toBeGreaterThanOrEqual(44);
}

for (const { caso, correo, clave } of [
  { caso: "una contraseña incorrecta", correo: dueno, clave: "no-es-la-clave" },
  {
    caso: "un correo inexistente",
    correo: "nadie@example.com",
    clave: contrasena,
  },
  { caso: "una cuenta que no es la del dueño", correo: otra, clave: contrasena },
]) {
  test(`rechaza ${caso} con el mismo mensaje`, async ({ page }) => {
    await ingresar(page, correo, clave);

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(RECHAZO);
    await expect(page.getByLabel("Correo")).toHaveValue(correo);
    await page.goto("/panel");
    await expect(page).toHaveURL("/panel/ingresar");
  });
}

test("el dueño ingresa, sigue dentro al recargar y sale", async ({ page }) => {
  await ingresar(page);
  await expect(page).toHaveURL("/panel/productos");
  await expect(titulo(page)).toBeVisible();
  // Quién tiene la sesión: el nombre del correo, que entra en la barra.
  await expect(page.getByRole("complementary").getByTitle(dueno)).toHaveText(
    dueno.split("@")[0]!,
  );

  const respuesta = await page.reload();

  await expect(titulo(page)).toBeVisible();
  const cache = respuesta!.headers()["cache-control"];
  expect(cache).toContain("private");
  expect(cache).toContain("no-store");

  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/panel/ingresar");

  await page.goto("/panel");
  await expect(page).toHaveURL("/panel/ingresar");
  await expect(titulo(page)).toHaveCount(0);
});

test("el ingreso no se guarda en cachés ni aparece en los buscadores", async ({
  page,
}) => {
  const respuesta = await page.goto("/panel/ingresar");

  await expect(
    page.getByRole("heading", { level: 1, name: "Ingresar al panel" }),
  ).toHaveCount(1);
  const cache = respuesta!.headers()["cache-control"];
  expect(cache).toContain("private");
  expect(cache).toContain("no-store");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test.describe("a 360 px", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("el ingreso entra en la pantalla", async ({ page }) => {
    await page.goto("/panel/ingresar");

    await expect(page.getByRole("button", { name: "Ingresar" })).toBeVisible();
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);
  });

  test("las secciones y la salida están en un menú", async ({ page }) => {
    await ingresar(page);
    await expect(titulo(page)).toBeVisible();
    await expect(navegacion(page)).toBeHidden();
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);

    const boton = accesos(page).getByRole("button", { name: "Más" });
    await boton.click();

    await expect(navegacion(page)).toBeVisible();
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);
    await page.keyboard.press("Escape");
    await expect(navegacion(page)).toBeHidden();

    await boton.click();
    await navegacion(page).getByRole("link", { name: "Productos" }).click();
    await expect(navegacion(page)).toBeHidden();

    await boton.click();
    await page.getByRole("button", { name: "Salir" }).click();
    await expect(page).toHaveURL("/panel/ingresar");
  });
});

test.describe("desde lg", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("la barra lateral está a la vista y no tiene enlaces rotos", async ({
    page,
  }) => {
    await ingresar(page);

    await expect(navegacion(page)).toBeVisible();
    await expect(accesos(page)).toBeHidden();
    await expect(
      navegacion(page).getByRole("link", { name: "Productos" }),
    ).toHaveAttribute("aria-current", "page");
    // Las secciones que faltan se anuncian, pero no se pueden abrir.
    await expect(navegacion(page).getByRole("link")).toHaveCount(1);
    await expect(
      navegacion(page).getByText("Resumen", { exact: true }),
    ).toBeVisible();
    await expect(navegacion(page).getByText("Pronto")).toHaveCount(7);
    await expect(page.getByRole("link", { name: "Ver tienda" })).toHaveAttribute(
      "href",
      "/",
    );
    // El nombre de cada sección entra en un solo renglón.
    const renglones = await navegacion(page)
      .getByRole("listitem")
      .evaluateAll((nodos) =>
        nodos.map((nodo) => {
          const textos = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
          const rango = document.createRange();
          rango.selectNodeContents(textos.nextNode()!);
          return rango.getClientRects().length;
        }),
      );
    expect(renglones).toEqual(Array(8).fill(1));
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);
  });
});
