import { expect, test } from "@playwright/test";

const SENTENCE = "Tienda de suplementos, indumentaria deportiva y accesorios.";

const ENTRIES = [
  { link: "Ver todos los productos", path: "/productos", title: "Productos" },
  {
    link: "Suplementos",
    path: "/categorias/suplementos",
    title: "Suplementos",
  },
  {
    link: "Indumentaria",
    path: "/categorias/indumentaria",
    title: "Indumentaria",
  },
  { link: "Accesorios", path: "/categorias/accesorios", title: "Accesorios" },
];

test.describe("home page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("declares Argentine Spanish as the document language", async ({
    page,
  }) => {
    await expect(page.locator("html")).toHaveAttribute("lang", "es-AR");
  });

  test("introduces the store in one Spanish sentence", async ({ page }) => {
    await expect(page).toHaveTitle("MoveFit");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("MoveFit");
    await expect(page.getByText(SENTENCE)).toBeVisible();
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      SENTENCE,
    );
  });

  test("links to the listing and the three categories", async ({ page }) => {
    const links = page.getByRole("link");

    await expect(links).toHaveText(ENTRIES.map((entry) => entry.link));
    for (const [index, { path }] of ENTRIES.entries()) {
      await expect(links.nth(index)).toHaveAttribute("href", path);
    }
  });

  test("shows no prices, cart or sample notice", async ({ page }) => {
    // Wait for the catalog entry first, so an empty page cannot pass.
    await expect(page.getByRole("link")).toHaveCount(ENTRIES.length);
    const body = page.locator("body");

    await expect(body).not.toContainText("$");
    await expect(body).not.toContainText(/carrito|pedido|whatsapp/i);
    await expect(body).not.toContainText("Catálogo de muestra");
  });

  test("leaves no scaffold or placeholder text", async ({ page }) => {
    await expect(page.locator("body")).not.toContainText(
      "Sitio en construcción",
    );
    await expect(page.locator("body")).not.toContainText("Hello world!");
    await expect(page).not.toHaveTitle(/Create Next App/);
  });

  for (const { link, path, title } of ENTRIES) {
    test(`leads to ${path} by following a link`, async ({ page }) => {
      await page.getByRole("link", { name: link }).click();

      await expect(page).toHaveURL(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    });
  }
});

test.describe("on a 360 px wide screen", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const path of ["/", "/productos", "/categorias/indumentaria"]) {
    test(`${path} needs no horizontal scrolling`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width).toBeLessThanOrEqual(360);
    });
  }
});
