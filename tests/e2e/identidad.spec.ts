import { expect, test, type Page } from "@playwright/test";

// La identidad visual y su movimiento. El contenido sale del catálogo de muestra.

const carrusel = (page: Page) =>
  page.getByRole("region", { name: "Productos" });

const desplazamiento = (page: Page) =>
  carrusel(page).evaluate((nodo) => nodo.scrollLeft);

/** La posición horizontal de una cinta, que avanza con la página. */
const cinta = (page: Page) =>
  page
    .locator("[data-cinta]")
    .first()
    .evaluate((nodo) => getComputedStyle(nodo).transform);

const animacionesActivas = (page: Page) =>
  page.evaluate(() => document.getAnimations().length);

async function inclinacion(page: Page) {
  const tarjeta = page.locator("[data-inclinable]").first();
  await tarjeta.scrollIntoViewIfNeeded();
  const caja = (await tarjeta.boundingBox())!;
  await page.mouse.move(caja.x + caja.width * 0.9, caja.y + caja.height * 0.1);
  return tarjeta;
}

test("marca la sección actual en el menú", async ({ page }) => {
  await page.goto("/categorias/suplementos");
  const menu = page.getByRole("navigation", { name: "Categorías" });

  await expect(menu.locator('[aria-current="page"]')).toHaveText(
    "Suplementos",
  );

  await menu.getByRole("link", { name: "Accesorios" }).click();

  await expect(menu.locator('[aria-current="page"]')).toHaveText("Accesorios");
});

test("oculta las cintas decorativas a los lectores de pantalla", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.locator("[data-cinta]")).toHaveCount(2);
  for (const nodo of await page.locator("[data-cinta]").all()) {
    await expect(nodo.locator("xpath=..")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  }
});

test("avanza las cintas, achica el encabezado y marca el avance al bajar", async ({
  page,
}) => {
  await page.goto("/");
  const antes = await cinta(page);
  const encabezado = page.getByRole("banner");
  const alto = (await encabezado.boundingBox())!.height;

  await page.mouse.wheel(0, 600);

  await expect.poll(() => cinta(page)).not.toBe(antes);
  await expect
    .poll(async () => (await encabezado.boundingBox())!.height)
    .toBeLessThan(alto);
  await expect
    .poll(() =>
      page.evaluate(() =>
        Number(document.documentElement.style.getPropertyValue("--avance")),
      ),
    )
    .toBeGreaterThan(0);
});

test.describe("carrusel de productos", () => {
  test("no avanza solo y se mueve con sus botones", async ({ page }) => {
    await page.goto("/");
    await carrusel(page).scrollIntoViewIfNeeded();
    await page.waitForTimeout(1_000);
    expect(await desplazamiento(page)).toBe(0);

    await page.getByRole("button", { name: "Más productos" }).click();
    await expect.poll(() => desplazamiento(page)).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Productos anteriores" }).click();
    await expect.poll(() => desplazamiento(page)).toBe(0);
  });

  test("se maneja con el teclado", async ({ page }) => {
    await page.goto("/");
    await carrusel(page).focus();

    await expect(carrusel(page)).toBeFocused();
    await expect(carrusel(page)).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("ArrowRight");

    await expect.poll(() => desplazamiento(page)).toBeGreaterThan(0);
  });

  test.describe("sin JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("muestra los productos sin botones inútiles", async ({ page }) => {
      await page.goto("/");

      await expect(carrusel(page).getByRole("heading", { level: 3 })).toHaveCount(
        6,
      );
      await expect(
        page.getByRole("button", { name: "Más productos" }),
      ).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  });
});

test.describe("tarjetas en 3D", () => {
  test("se inclinan hacia el cursor", async ({ page }) => {
    await page.goto("/productos");
    const tarjeta = await inclinacion(page);

    await expect(tarjeta).not.toHaveCSS("transform", "none");
  });

  for (const { donde, path, contiene } of [
    {
      donde: "las categorías del inicio",
      path: "/",
      contiene: (page: Page) =>
        page.getByRole("heading", { name: "Suplementos" }),
    },
    {
      donde: "el carrusel",
      path: "/",
      contiene: (page: Page) =>
        page.getByRole("heading", { name: "Remera de muestra" }),
    },
    {
      donde: "la foto principal del detalle",
      path: "/productos/botella",
      contiene: (page: Page) =>
        page.getByRole("img", { name: "Botella de muestra: vista de frente" }),
    },
  ]) {
    test(`también inclina ${donde}, y no con reducir movimiento`, async ({
      page,
    }) => {
      await page.goto(path);
      const tarjeta = page
        .locator("[data-inclinable]")
        .filter({ has: contiene(page) });

      await tarjeta.hover({ position: { x: 20, y: 20 } });
      await expect(tarjeta).not.toHaveCSS("transform", "none");

      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(tarjeta).toHaveCSS("transform", "none");
    });
  }

  test("la tarjeta de categoría sigue abriendo su página", async ({ page }) => {
    await page.goto("/");
    const foto = page.getByRole("img", {
      name: "Botella de muestra: vista de frente",
    });
    const tarjeta = page.getByRole("main").getByRole("listitem").filter({
      has: page.getByRole("heading", { name: "Accesorios" }),
    });
    await tarjeta.scrollIntoViewIfNeeded();
    const caja = (await tarjeta.locator(foto).boundingBox())!;

    await page.mouse.click(
      caja.x + caja.width / 2,
      caja.y + caja.height / 2,
    );

    await expect(page).toHaveURL("/categorias/accesorios");
  });

  test("siguen abriendo el producto al hacer clic en la imagen", async ({
    page,
  }) => {
    await page.goto("/productos");
    const imagen = page.getByRole("img", {
      name: "Botella de muestra: vista de frente",
    });
    await imagen.scrollIntoViewIfNeeded();
    const caja = (await imagen.boundingBox())!;

    await page.mouse.click(
      caja.x + caja.width / 2,
      caja.y + caja.height / 2,
    );

    await expect(page).toHaveURL("/productos/botella");
  });
});

test.describe("con reducir movimiento", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("nada se mueve y todo el contenido se ve", async ({ page }) => {
    await page.goto("/");

    expect(await animacionesActivas(page)).toBe(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
      "opacity",
      "1",
    );
    const antes = await cinta(page);
    const alto = (await page.getByRole("banner").boundingBox())!.height;

    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(500);

    expect(await cinta(page)).toBe(antes);
    expect((await page.getByRole("banner").boundingBox())!.height).toBe(alto);
    const tarjeta = await inclinacion(page);
    await expect(tarjeta).toHaveCSS("transform", "none");
  });
});

for (const ancho of [360, 1280]) {
  test.describe(`a ${ancho} px de ancho`, () => {
    test.use({ viewport: { width: ancho, height: 800 } });

    for (const path of ["/", "/productos", "/productos/remera"]) {
      test(`${path} no tiene desplazamiento horizontal`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.mouse.wheel(0, 2_000);

        const sobrante = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(sobrante).toBeLessThanOrEqual(0);
      });
    }
  });
}
