import { expect, test } from "@playwright/test";

const NOTICE = "Catálogo de muestra: los productos y precios son ejemplos.";

const CATEGORIES = [
  {
    name: "Suplementos",
    path: "/categorias/suplementos",
    products: ["Proteína en polvo de muestra", "Barra de cereal de muestra"],
  },
  {
    name: "Indumentaria",
    path: "/categorias/indumentaria",
    products: ["Remera de muestra", "Calza de muestra"],
  },
  {
    name: "Accesorios",
    path: "/categorias/accesorios",
    // El borrador "Mochila de muestra" pertenece aquí y debe seguir oculto.
    products: ["Botella de muestra", "Banda elástica de muestra"],
  },
];

const NAV = [
  { name: "Todos los productos", path: "/productos" },
  ...CATEGORIES,
];

for (const category of CATEGORIES) {
  test(`muestra solo los productos de ${category.name}`, async ({ page }) => {
    const response = await page.goto(category.path);

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`${category.name} | MoveFit`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      category.name,
    );
    await expect(
      page.getByRole("main").getByRole("heading", { level: 2 }),
    ).toHaveText(category.products);
    await expect(page.getByText(NOTICE)).toBeVisible();
  });
}

for (const current of NAV) {
  test(`navega el catálogo desde ${current.path}`, async ({ page }) => {
    await page.goto(current.path);
    const nav = page.getByRole("navigation", { name: "Categorías" });

    await expect(nav.getByRole("link")).toHaveText(
      NAV.map((entry) => entry.name),
    );
    for (const { name, path } of NAV) {
      await expect(nav.getByRole("link", { name })).toHaveAttribute(
        "href",
        path,
      );
    }
    await expect(nav.locator('[aria-current="page"]')).toHaveText(current.name);
  });
}

for (const path of ["/categorias/calzado", "/no-existe"]) {
  test(`responde "no encontrada" en español a ${path}`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle("Página no encontrada | MoveFit");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Página no encontrada",
    );
    await expect(
      page.getByRole("link", { name: "Ver todos los productos" }),
    ).toHaveAttribute("href", "/productos");
  });
}
