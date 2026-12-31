import { randomUUID } from "node:crypto";
import { expect, test, type Cookie, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { guardarCuenta } from "../../scripts/catalog/cuenta";
import { leerEntornoDePruebas } from "../../scripts/catalog/env";
import { prepararPruebas } from "../../scripts/catalog/pruebas";
import { connect, type Sql } from "../../scripts/catalog/store";

// El listado y el editor de productos del panel, con la cuenta real del dueño.
// El archivo empieza sin productos y al terminar restaura el catálogo de muestra.
// Las pruebas comparten los datos y se ejecutan en orden.

const contrasena: string = randomUUID();
const dueno = `test-fixture-${randomUUID()}@example.com`;

let restaurar: () => Promise<void>;
let sql: Sql;
let sesion: Cookie[];
let duenoId: string;
/** Una cuenta que existe pero no es la del dueño. */
let otraId: string;

const administracionDeAuth = (env: ReturnType<typeof leerEntornoDePruebas>) =>
  createClient(env.supabaseUrl, env.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin;

test.beforeAll(async ({ browser }) => {
  restaurar = await prepararPruebas({ ...sampleCatalog, products: [] });
  const env = leerEntornoDePruebas();
  sql = connect(env.databaseUrl);
  await sql`delete from private.administradores`;
  await guardarCuenta(env, { correo: dueno, contrasena });
  const [cuenta] = await sql`select id from auth.users where email = ${dueno}`;
  duenoId = cuenta!.id;
  const otra = await administracionDeAuth(env).createUser({
    email: `test-fixture-${randomUUID()}@example.com`,
    password: randomUUID(),
    email_confirm: true,
  });
  otraId = otra.data.user!.id;

  // Un solo ingreso: el servicio limita los intentos por dirección.
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/panel/ingresar");
  await page.getByLabel("Correo").fill(dueno);
  await page.getByLabel("Contraseña").fill(contrasena);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL("/panel/productos");
  sesion = await context.cookies();
  await context.close();
});

test.afterAll(async () => {
  const env = leerEntornoDePruebas();
  const admin = administracionDeAuth(env);
  try {
    await sql`delete from private.administradores`;
    await admin.deleteUser(duenoId);
    await admin.deleteUser(otraId);
  } finally {
    await sql.end();
    await restaurar();
  }
});

test.beforeEach(async ({ context }) => {
  await context.addCookies(sesion);
});

const campo = (page: Page, nombre: string) =>
  page.getByLabel(nombre, { exact: true });
const buscador = (page: Page) =>
  page.getByRole("searchbox", { name: "Buscar productos" });
const guardar = (page: Page) =>
  page.getByRole("button", { name: "Guardar", exact: true });
const aviso = (page: Page) => page.getByRole("main").getByRole("alert");
const confirmacion = (page: Page) => page.getByRole("main").getByRole("status");
const renglon = (page: Page, nombre: string) =>
  page.getByRole("main").getByRole("listitem").filter({ hasText: nombre });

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
    .locator(
      "a:visible, button:visible, input:visible, select:visible, textarea:visible",
    )
    .evaluateAll((nodos) =>
      nodos.map((nodo) => nodo.getBoundingClientRect().height),
    );
  expect(altos.length).toBeGreaterThan(0);
  expect(Math.min(...altos)).toBeGreaterThanOrEqual(44);
}

/** Un producto puesto en la base, en la posición de los datos ya cargados. */
async function sembrar({
  nombre,
  estado = "draft",
  opciones = [] as string[],
  variantes,
}: {
  nombre: string;
  estado?: string;
  opciones?: string[];
  variantes: { valores?: string[]; precio: number; stock: number }[];
}) {
  const id = randomUUID();
  await sql`
    insert into public.products
      (id, slug, name, description, category_id, status, option_names)
    select ${id}, ${`test-fixture-${id}`}, ${nombre}, 'Producto de prueba.',
      id, ${estado}, ${opciones}
    from public.categories where slug = 'accesorios' and padre_id is null`;
  for (const [posicion, variante] of variantes.entries()) {
    await sql`
      insert into public.variants
        (product_id, option_values, price_centavos, stock, position)
      values (${id}, ${variante.valores ?? []}, ${variante.precio},
        ${variante.stock}, ${posicion})`;
  }
  return id;
}

async function guardado(nombre: string) {
  const rows = await sql`
    select p.id, p.name, p.status, p.version, p.description, p.costo_centavos,
      c.slug as categoria, s.slug as subcategoria, m.nombre as marca,
      (select json_agg(json_build_object(
          'precio', v.price_centavos, 'stock', v.stock) order by v.position)
        from public.variants v where v.product_id = p.id) as variantes
    from public.products p
    left join public.categories c on c.id = p.category_id
    left join public.categories s on s.id = p.subcategoria_id
    left join public.marcas m on m.id = p.marca_id
    where p.name = ${nombre}`;
  return rows[0];
}

const accion = (page: Page, nombre: string) =>
  page.getByRole("button", { name: nombre, exact: true });
/** El renglón del título, con la etiqueta del estado. */
const estadoDelProducto = (page: Page) =>
  page.getByRole("group", { name: "Estado del producto" });

async function abrir(page: Page, nombre: string) {
  await page.goto("/panel/productos");
  await renglon(page, nombre).getByRole("link").click();
  await expect(
    page.getByRole("heading", { level: 1, name: nombre }),
  ).toBeVisible();
}

/** El panel no ofrece borrar productos. */
async function sinBorrado(page: Page) {
  await expect(
    page.getByRole("main").getByRole("button", { name: /borrar|eliminar/i }),
  ).toHaveCount(0);
}

const DIRECCION_DE_PRODUCTO =/\/panel\/productos\/[0-9a-f-]{36}(\?creado=1)?$/;

test.describe("en el teléfono", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("sin productos, invita a crear el primero", async ({ page }) => {
    await page.goto("/panel");

    await expect(page).toHaveURL("/panel/productos");
    await expect(page.getByRole("main")).toContainText(
      "Todavía no hay productos.",
    );
    await expect(buscador(page)).toHaveCount(0);
    await expect(
      page.getByRole("navigation", { name: "Accesos rápidos" }).getByRole(
        "link",
        { name: "Productos" },
      ),
    ).toHaveAttribute("aria-current", "page");
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);

    await page.getByRole("link", { name: "Crear el primer producto" }).click();
    await expect(page).toHaveURL("/panel/productos/nuevo");
  });

  test("crea un borrador que los visitantes no ven", async ({ page }) => {
    await page.goto("/panel/productos/nuevo");
    await expect(
      page.getByRole("heading", { level: 1, name: "Nuevo producto" }),
    ).toBeVisible();
    // "Guardar" está a la vista sin desplazarse.
    await expect(guardar(page)).toBeInViewport({ ratio: 1 });
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);

    await campo(page, "Nombre").fill("Botella de prueba");
    await campo(page, "Categoría").selectOption({ label: "Accesorios" });
    await campo(page, "Precio").fill("15.000");
    await campo(page, "Stock").fill("4");
    await guardar(page).click();

    await expect(page).toHaveURL(DIRECCION_DE_PRODUCTO);
    await expect(confirmacion(page)).toHaveText("Borrador guardado.");
    await expect(
      page.getByRole("heading", { level: 1, name: "Botella de prueba" }),
    ).toBeVisible();
    await expect(campo(page, "Precio")).toHaveValue("15000");
    await expect(campo(page, "Costo")).toHaveValue("");
    await expect(guardar(page)).toBeInViewport({ ratio: 1 });
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);
    expect(await guardado("Botella de prueba")).toMatchObject({
      status: "draft",
      categoria: "accesorios",
      costo_centavos: null,
      variantes: [{ precio: 1500000, stock: 4 }],
    });

    await page.goto("/panel/productos");
    const fila = renglon(page, "Botella de prueba");
    await expect(fila).toContainText("Borrador");
    await expect(fila).toContainText("Stock: 4");
    await page.goto("/productos");
    await expect(page.getByText("Botella de prueba")).toHaveCount(0);
  });

  test("señala cada campo que falla sin perder lo escrito", async ({
    page,
  }) => {
    await page.goto("/panel/productos/nuevo");
    await campo(page, "Nombre").fill("Guantes de prueba");
    await campo(page, "Descripción").fill("Con agarre.");
    await campo(page, "Precio").fill("12,50");
    await campo(page, "Stock").fill("-1");
    await guardar(page).click();

    await expect(aviso(page)).toHaveText("Revise los campos marcados.");
    for (const [nombre, mensaje] of [
      ["Categoría", "Elija una categoría."],
      ["Precio", "Escriba el precio en pesos enteros, sin signos ni decimales."],
      ["Stock", "El stock debe ser un número entero entre 0 y 1.000.000."],
    ] as const) {
      await expect(campo(page, nombre)).toHaveAttribute("aria-invalid", "true");
      await expect(campo(page, nombre)).toHaveAccessibleDescription(
        new RegExp(mensaje.replaceAll(".", "\\.")),
      );
    }
    // El primero con error recibe el foco.
    await expect(campo(page, "Categoría")).toBeFocused();
    await expect(campo(page, "Nombre")).toHaveValue("Guantes de prueba");
    await expect(campo(page, "Descripción")).toHaveValue("Con agarre.");
    await expect(campo(page, "Precio")).toHaveValue("12,50");
    await expect(page).toHaveURL("/panel/productos/nuevo");
    expect(await guardado("Guantes de prueba")).toBeUndefined();
    await sinDesplazamientoHorizontal(page);

    await campo(page, "Categoría").selectOption({ label: "Accesorios" });
    await campo(page, "Precio").fill("8000");
    await campo(page, "Stock").fill("");
    await guardar(page).click();

    await expect(page).toHaveURL(DIRECCION_DE_PRODUCTO);
    expect(await guardado("Guantes de prueba")).toMatchObject({
      description: "Con agarre.",
      variantes: [{ precio: 800000, stock: 0 }],
    });
  });

  test("edita los datos, la clasificación y el costo más de una vez", async ({
    page,
  }) => {
    await sql`insert into public.marcas (nombre) values ('Marca de prueba')`;
    await page.goto("/panel/productos");
    await renglon(page, "Botella de prueba").getByRole("link").click();

    await campo(page, "Nombre").fill("Remera de prueba");
    await campo(page, "Categoría").selectOption({ label: "Indumentaria" });
    await campo(page, "Subcategoría").selectOption({ index: 1 });
    await campo(page, "Marca").selectOption({ label: "Marca de prueba" });
    await campo(page, "Costo").fill("9000");
    await guardar(page).click();

    await expect(confirmacion(page)).toHaveText("Cambios guardados.");
    await expect(
      page.getByRole("heading", { level: 1, name: "Remera de prueba" }),
    ).toBeVisible();
    // Un segundo guardado usa la versión nueva.
    await campo(page, "Stock").fill("7");
    await expect(confirmacion(page)).toHaveText("");
    await guardar(page).click();
    await expect(confirmacion(page)).toHaveText("Cambios guardados.");

    const producto = await guardado("Remera de prueba");
    expect(producto).toMatchObject({
      version: 3,
      categoria: "indumentaria",
      marca: "Marca de prueba",
      costo_centavos: "900000",
      variantes: [{ precio: 1500000, stock: 7 }],
    });
    expect(producto!.subcategoria).not.toBeNull();
    await page.reload();
    await expect(campo(page, "Marca")).toHaveValue(/[0-9a-f-]{36}/);
    await expect(campo(page, "Costo")).toHaveValue("9000");

    // Al cambiar de categoría, la subcategoría anterior no viaja.
    await campo(page, "Categoría").selectOption({ label: "Accesorios" });
    await guardar(page).click();
    await expect(confirmacion(page)).toHaveText("Cambios guardados.");
    expect(await guardado("Remera de prueba")).toMatchObject({
      categoria: "accesorios",
      subcategoria: null,
    });
  });

  test("lista los tres estados con su stock", async ({ page }) => {
    await sembrar({
      nombre: "Publicado de prueba",
      estado: "published",
      variantes: [{ precio: 100, stock: 3 }],
    });
    await sembrar({
      nombre: "Archivado de prueba",
      estado: "archived",
      variantes: [{ precio: 100, stock: 0 }],
    });

    await page.goto("/panel/productos");

    for (const [nombre, estado, stock] of [
      ["Remera de prueba", "Borrador", 7],
      ["Publicado de prueba", "Publicado", 3],
      ["Archivado de prueba", "Archivado", 0],
    ] as const) {
      await expect(renglon(page, nombre)).toContainText(estado);
      await expect(renglon(page, nombre)).toContainText(`Stock: ${stock}`);
      await expect(renglon(page, nombre).getByRole("link")).toHaveCount(1);
    }
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);
  });

  test("busca por nombre sin distinguir mayúsculas ni acentos", async ({
    page,
  }) => {
    await page.goto("/panel/productos");
    const filas = page.getByRole("main").getByRole("listitem");
    await expect(filas).toHaveCount(4);
    await expect(confirmacion(page)).toHaveText("");
    await controlesComodos(page);

    await buscador(page).fill("  GUÁNT ");

    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText("Guantes de prueba");
    await expect(confirmacion(page)).toHaveText("1 de 4 productos");
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);

    await buscador(page).fill("<b>no existe</b>.*");

    await expect(filas).toHaveCount(0);
    // Lo escrito se muestra como texto, no se interpreta.
    await expect(page.getByRole("main")).toContainText(
      "Ningún producto coincide con «<b>no existe</b>.*».",
    );
    await expect(confirmacion(page)).toHaveText("0 de 4 productos");
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);

    await page.getByRole("button", { name: "Borrar búsqueda" }).click();

    await expect(filas).toHaveCount(4);
    await expect(buscador(page)).toHaveValue("");
    await expect(buscador(page)).toBeFocused();

    await buscador(page).fill("remera");
    await filas.getByRole("link").click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Remera de prueba" }),
    ).toBeVisible();
  });

  test("con opciones no ofrece el stock ni unifica precios sin que se ingrese uno", async ({
    page,
  }) => {
    const id = await sembrar({
      nombre: "Calza de prueba",
      opciones: ["Talle"],
      variantes: [
        { valores: ["S"], precio: 1000000, stock: 2 },
        { valores: ["M"], precio: 1200000, stock: 5 },
      ],
    });
    await page.goto(`/panel/productos/${id}`);

    await expect(page.getByRole("main")).toContainText(
      "Las variantes tienen precios distintos",
    );
    await expect(campo(page, "Precio")).toHaveValue("");
    await expect(campo(page, "Stock")).toHaveCount(0);
    await campo(page, "Nombre").fill("Calza larga de prueba");
    await guardar(page).click();

    await expect(campo(page, "Precio")).toHaveAttribute("aria-invalid", "true");
    expect(await guardado("Calza de prueba")).toMatchObject({
      version: 1,
      variantes: [
        { precio: 1000000, stock: 2 },
        { precio: 1200000, stock: 5 },
      ],
    });

    await campo(page, "Precio").fill("11000");
    await guardar(page).click();

    await expect(confirmacion(page)).toHaveText("Cambios guardados.");
    await expect(page.getByRole("main")).not.toContainText("precios distintos");
    expect(await guardado("Calza larga de prueba")).toMatchObject({
      variantes: [
        { precio: 1100000, stock: 2 },
        { precio: 1100000, stock: 5 },
      ],
    });
  });

  test("un producto nuevo aparece primero en el panel y en la tienda", async ({
    page,
  }) => {
    await page.goto("/panel/productos/nuevo");
    await campo(page, "Nombre").fill("Novedad de prueba");
    await campo(page, "Descripción").fill("Recién llegada.");
    await campo(page, "Categoría").selectOption({ label: "Accesorios" });
    await campo(page, "Precio").fill("500");
    await guardar(page).click();
    await expect(page).toHaveURL(DIRECCION_DE_PRODUCTO);
    await sql`
      update public.products set status = 'published'
      where name = 'Novedad de prueba'`;

    await page.goto("/panel/productos");
    await expect(
      page.getByRole("main").getByRole("listitem").first(),
    ).toContainText("Novedad de prueba");
    await page.goto("/productos");
    await expect(
      page.getByRole("main").getByRole("heading", { level: 2 }),
    ).toHaveText(["Novedad de prueba", "Publicado de prueba"]);
  });

  test("publica un borrador completo y la tienda lo muestra sin aviso", async ({
    page,
  }) => {
    await abrir(page, "Guantes de prueba");
    await expect(accion(page, "Publicar")).toBeEnabled();
    await expect(accion(page, "Archivar")).toBeEnabled();
    await expect(accion(page, "Restaurar")).toHaveCount(0);
    await sinBorrado(page);

    // Con cambios sin guardar no se publica; al deshacerlos, sí.
    await campo(page, "Nombre").fill("Guantes de prueba nuevos");
    await expect(accion(page, "Publicar")).toBeDisabled();
    await expect(page.getByRole("main")).toContainText(
      "Guarde los cambios para publicar.",
    );
    await campo(page, "Nombre").fill("Guantes de prueba");
    await expect(accion(page, "Publicar")).toBeEnabled();
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);

    const antes = (await guardado("Guantes de prueba"))!;
    await accion(page, "Publicar").click();

    await expect(confirmacion(page)).toHaveText("Producto publicado.");
    await expect(estadoDelProducto(page)).toContainText("Publicado");
    await expect(accion(page, "Publicar")).toHaveCount(0);
    expect(await guardado("Guantes de prueba")).toMatchObject({
      status: "published",
      version: antes.version + 1,
    });
    // La pantalla usa la versión nueva.
    await campo(page, "Stock").fill("2");
    await guardar(page).click();
    await expect(confirmacion(page)).toHaveText("Cambios guardados.");

    await page.goto("/productos");
    await expect(
      page.getByRole("heading", { level: 2, name: "Guantes de prueba" }),
    ).toBeVisible();
    // Solo hay productos del dueño: ni aviso de muestra ni de demostración.
    await expect(page.getByText(/^Catálogo de (muestra|demostración)/)).toHaveCount(
      0,
    );
  });

  test("dice qué falta y publica después de completarlo", async ({ page }) => {
    await sql`
      update public.variants set price_centavos = null
      where product_id =
        (select id from public.products where name = 'Remera de prueba')`;
    await abrir(page, "Remera de prueba");

    await accion(page, "Publicar").click();

    await expect(aviso(page)).toHaveText(
      "No se publicó: un producto publicado necesita descripción y precio.",
    );
    await expect(estadoDelProducto(page)).toContainText("Borrador");
    expect((await guardado("Remera de prueba"))!.status).toBe("draft");
    await sinDesplazamientoHorizontal(page);

    await campo(page, "Descripción").fill("Algodón.");
    await campo(page, "Precio").fill("15000");
    await expect(accion(page, "Publicar")).toBeDisabled();
    await guardar(page).click();
    await expect(confirmacion(page)).toHaveText("Cambios guardados.");
    await accion(page, "Publicar").click();

    await expect(confirmacion(page)).toHaveText("Producto publicado.");
    expect((await guardado("Remera de prueba"))!.status).toBe("published");
  });

  test("pide guardar un borrador agregado a mano sin dirección", async ({
    page,
  }) => {
    const id = await sembrar({
      nombre: "Sin dirección de prueba",
      variantes: [{ precio: 100, stock: 1 }],
    });
    await sql`update public.products set slug = null where id = ${id}`;
    await page.goto(`/panel/productos/${id}`);

    await accion(page, "Publicar").click();

    await expect(aviso(page)).toHaveText(
      "No se publicó: guarde el producto para crear su dirección web y vuelva a publicarlo.",
    );
    await expect(estadoDelProducto(page)).toContainText("Borrador");

    await guardar(page).click();
    await expect(confirmacion(page)).toHaveText("Cambios guardados.");
    await accion(page, "Publicar").click();
    await expect(confirmacion(page)).toHaveText("Producto publicado.");
  });

  test("archiva y restaura como borrador, sin borrar", async ({ page }) => {
    await abrir(page, "Guantes de prueba");

    await accion(page, "Archivar").click();

    await expect(confirmacion(page)).toHaveText("Producto archivado.");
    await expect(estadoDelProducto(page)).toContainText("Archivado");
    await expect(accion(page, "Archivar")).toHaveCount(0);
    await expect(accion(page, "Publicar")).toHaveCount(0);
    await sinBorrado(page);
    await controlesComodos(page);
    expect((await guardado("Guantes de prueba"))!.status).toBe("archived");
    await page.goto("/productos");
    await expect(page.getByText("Guantes de prueba")).toHaveCount(0);

    await abrir(page, "Guantes de prueba");
    await accion(page, "Restaurar").click();

    await expect(confirmacion(page)).toHaveText(
      "Producto restaurado como borrador.",
    );
    await expect(estadoDelProducto(page)).toContainText("Borrador");
    await expect(accion(page, "Publicar")).toBeEnabled();
    expect((await guardado("Guantes de prueba"))!.status).toBe("draft");
    await page.goto("/productos");
    await expect(page.getByText("Guantes de prueba")).toHaveCount(0);
  });

  test("no publica ni archiva para una cuenta que ya no es la del dueño", async ({
    page,
  }) => {
    for (const nombre of ["Publicar", "Archivar"]) {
      await page.context().addCookies(sesion);
      await abrir(page, "Guantes de prueba");
      const antes = (await guardado("Guantes de prueba"))!;
      // La sesión sigue abierta, pero el dueño pasa a ser otra cuenta.
      await sql`delete from private.administradores`;
      try {
        await sql`
          insert into private.administradores (usuario_id) values (${otraId})`;
        await accion(page, nombre).click();

        await expect(page).toHaveURL("/panel/ingresar");
        expect(await guardado("Guantes de prueba")).toMatchObject({
          status: "draft",
          version: antes.version,
        });
      } finally {
        await sql`delete from private.administradores`;
        await sql`
          insert into private.administradores (usuario_id) values (${duenoId})`;
      }
    }
  });

  test("al dueño retirado no le guarda nada", async ({ page }) => {
    await page.goto("/panel/productos");
    await renglon(page, "Guantes de prueba").getByRole("link").click();
    await campo(page, "Nombre").fill("Guantes retirados");
    await sql`delete from private.administradores`;

    try {
      await guardar(page).click();

      await expect(page).toHaveURL("/panel/ingresar");
      expect(await guardado("Guantes retirados")).toBeUndefined();
    } finally {
      await sql`
        insert into private.administradores (usuario_id) values (${duenoId})`;
    }
  });

  test("no muestra productos a quien no tiene sesión", async ({
    page,
    context,
  }) => {
    await context.clearCookies();
    const { id } = (await guardado("Guantes de prueba"))!;

    for (const ruta of [
      "/panel",
      "/panel/productos",
      "/panel/productos/nuevo",
      `/panel/productos/${id}`,
    ]) {
      await page.goto(ruta);
      await expect(page).toHaveURL("/panel/ingresar");
      await expect(page.getByText("Guantes de prueba")).toHaveCount(0);
    }
  });

  test("un producto que no existe no muestra un formulario", async ({
    page,
  }) => {
    const respuesta = await page.goto(`/panel/productos/${randomUUID()}`);

    expect(respuesta!.status()).toBe(404);
    await expect(guardar(page)).toHaveCount(0);
  });
});

test.describe("desde lg", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("el editor usa dos columnas sin superponerse", async ({ page }) => {
    await page.goto("/panel/productos");
    await expect(
      page
        .getByRole("navigation", { name: "Secciones del panel" })
        .getByRole("link", { name: "Productos" }),
    ).toHaveAttribute("aria-current", "page");
    await page.getByRole("link", { name: "Nuevo producto" }).click();

    const nombre = (await campo(page, "Nombre").boundingBox())!;
    const precio = (await campo(page, "Precio").boundingBox())!;

    expect(precio.x).toBeGreaterThanOrEqual(nombre.x + nombre.width);
    await expect(guardar(page)).toBeInViewport({ ratio: 1 });
    await expect(
      page
        .getByRole("navigation", { name: "Secciones del panel" })
        .getByRole("link", { name: "Productos" }),
    ).toHaveAttribute("aria-current", "page");
    await sinDesplazamientoHorizontal(page);
    await controlesComodos(page);
  });
});
