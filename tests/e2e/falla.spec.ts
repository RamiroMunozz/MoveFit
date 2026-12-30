import { createServer, request } from "node:http";
import { expect, test } from "@playwright/test";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { PUERTOS_DE_PRUEBAS } from "../../scripts/catalog/env";

// Dos servidores más, con la misma compilación, que no pueden leer sus datos.
// Los define playwright.config.ts.
const SERVERS = [
  { name: "base de datos inalcanzable", origin: "http://127.0.0.1:3101" },
  { name: "configuración ausente", origin: "http://127.0.0.1:3102" },
];

const PATHS = [
  "/",
  "/productos",
  "/categorias/suplementos",
  "/productos/botella",
];

// Nada de esto puede llegar al visitante.
const INTERNAL = [
  "SUPABASE",
  "Faltan variables",
  "No se pudo leer el catálogo",
  "fetch failed",
  "127.0.0.1:3199",
  ...sampleCatalog.products.map((product) => product.name),
];

for (const server of SERVERS) {
  for (const path of PATHS) {
    test(`responde 500 en español con ${server.name} en ${path}`, async ({
      page,
    }) => {
      const response = await page.goto(`${server.origin}${path}`);

      expect(response?.status()).toBe(500);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "No pudimos cargar la página",
      );
      await expect(
        page.getByRole("button", { name: "Reintentar" }),
      ).toBeVisible();
      const html = `${await response?.text()}${await page.content()}`;
      for (const text of INTERNAL) {
        expect(html).not.toContain(text);
      }
    });
  }
}

test("Reintentar recupera la página cuando vuelve la base de datos", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:3101/productos");
  const retry = page.getByRole("button", { name: "Reintentar" });
  await expect(retry).toBeVisible();

  // Abre el puerto que estaba cerrado y reenvía todo a la API local.
  const proxy = createServer((incoming, outgoing) => {
    const { method, url, headers } = incoming;
    const target = request(
      {
        host: "127.0.0.1",
        port: PUERTOS_DE_PRUEBAS.api,
        method,
        path: url,
        headers,
      },
      (response) => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(outgoing);
      },
    );
    target.on("error", () => outgoing.destroy());
    incoming.pipe(target);
  });
  await new Promise<void>((resolve, reject) => {
    proxy.once("error", reject);
    proxy.listen(3199, "127.0.0.1", resolve);
  });
  try {
    await retry.click();
    await expect(page.locator('a[href="/productos/botella"]')).toBeVisible();
    await expect(retry).toBeHidden();
  } finally {
    proxy.closeAllConnections();
    await new Promise((resolve) => proxy.close(resolve));
  }
});

test("con los datos disponibles, un producto desconocido da 404", async ({
  page,
}) => {
  const response = await page.goto("/productos/no-existe");

  expect(response?.status()).toBe(404);
});
