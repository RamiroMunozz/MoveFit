import { expect, test } from "@playwright/test";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { loadLocalEnv } from "../../scripts/catalog/env";
import { connect, replaceCatalog, type Sql } from "../../scripts/catalog/store";

// Cambia los datos con acceso privilegiado mientras la aplicación compilada se
// ejecuta: la siguiente solicitud debe verlos.

let sql: Sql;

test.beforeAll(() => {
  sql = connect(loadLocalEnv().databaseUrl);
});

test.afterEach(() => replaceCatalog(sql, sampleCatalog));

test.afterAll(() => sql.end());

test("muestra un precio nuevo sin recompilar", async ({ page }) => {
  const price = page.getByRole("status").locator("p").first();
  await page.goto("/productos/botella");
  await expect(price).toHaveText("$ 8.000,00");

  await sql`
    update public.variants set price_centavos = 1234500
    where product_id =
      (select id from public.products where slug = 'botella')`;
  await page.reload();

  await expect(price).toHaveText("$ 12.345,00");
});

// Las filas son de origen "sample", así la restauración las borra.
test("muestra valores nuevos guardados solo como datos", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Secciones de Accesorios" });
  await page.goto("/categorias/accesorios");
  await expect(nav).toHaveCount(0);

  await sql.begin(async (tx) => {
    const [marca] = await tx`
      insert into public.marcas (nombre, origen)
      values ('Test fixture marca viva', 'sample') returning id`;
    const [subcategoria] = await tx`
      insert into public.categories (slug, name, origin, padre_id)
      select 'test-fixture-viva', 'Test fixture sección', 'sample', id
      from public.categories where slug = 'accesorios' and padre_id is null
      returning id`;
    const [product] = await tx`
      update public.products
      set marca_id = ${marca!.id}, subcategoria_id = ${subcategoria!.id},
        option_names = '{Material}'
      where slug = 'botella' returning id`;
    await tx`
      update public.variants set option_values = '{Acero}'
      where product_id = ${product!.id}`;
  });

  await page.reload();
  await nav.getByRole("link", { name: "Test fixture sección" }).click();
  await expect(page).toHaveURL("/categorias/accesorios/test-fixture-viva");
  await page.getByRole("link", { name: "Botella de muestra" }).click();

  const main = page.getByRole("main");
  await expect(main).toContainText("Test fixture marca viva");
  await expect(
    main.getByRole("link", { name: "Test fixture sección" }),
  ).toBeVisible();
  await expect(
    main.getByRole("group", { name: "Material" }).getByRole("link"),
  ).toHaveText(["Acero"]);
});

test("deja de mostrar un producto archivado", async ({ page }) => {
  const names = page.getByRole("main").getByRole("heading", { level: 2 });
  await page.goto("/productos");
  await expect(names).toContainText(["Banda elástica de muestra"]);

  await sql`
    update public.products set status = 'archived'
    where slug = 'banda-elastica'`;
  await page.reload();

  await expect(names).toHaveCount(5);
  await expect(names).not.toContainText(["Banda elástica de muestra"]);
  const response = await page.goto("/productos/banda-elastica");
  expect(response?.status()).toBe(404);
});
