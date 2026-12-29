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
