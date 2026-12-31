import { createHash, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect, env, privilegios, removeFixtures } from "./support";

// Quién puede escribir: el dueño, otra cuenta y el público. Todos pasan por la
// API con la clave publicable. La conexión directa y la clave secreta solo
// preparan datos y comprueban qué quedó guardado.
const sql = connect();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.supabaseUrl, env.secretKey, options);
const nuevoCliente = () =>
  createClient(env.supabaseUrl, env.publishableKey, options);
const publico = nuevoCliente();
const dueno = nuevoCliente();
const otra = nuevoCliente();

const BUCKET = "imagenes-producto";
const PERMISSION_DENIED = "42501";
const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";

const usuarios = { dueno: "", otra: "" };
const ids = { categoria: "", borrador: "", variante: "", marca: "", imagen: "" };
const subidos: string[] = [];

/** Ruta de un archivo de prueba, distinta en cada llamada. */
function ruta(origen = "store") {
  const hash = createHash("sha256").update(randomUUID()).digest("hex");
  return `${origen}/${hash}.png`;
}

const contenido = Buffer.from("Test fixture image");
const png = { contentType: "image/png" };

async function subir(cliente: SupabaseClient, destino: string) {
  const answer = await cliente.storage
    .from(BUCKET)
    .upload(destino, contenido, png);
  if (!answer.error) subidos.push(destino);
  return answer;
}

/** Si el archivo existe, según la base y sin pasar por las políticas. */
async function existe(destino: string): Promise<boolean> {
  const rows = await sql`
    select 1 from storage.objects
    where bucket_id = ${BUCKET} and name = ${destino}`;
  return rows.length === 1;
}

async function crearCuenta(cliente: SupabaseClient): Promise<string> {
  const email = `test-fixture-${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const sesion = await cliente.auth.signInWithPassword({ email, password });
  if (sesion.error) throw sesion.error;
  return data.user.id;
}

const registrarDueno = () => sql`
  insert into private.administradores (usuario_id) values (${usuarios.dueno})`;

const archivos = { borrador: ruta(), sinUso: ruta(), muestra: ruta("sample") };

beforeAll(async () => {
  await removeFixtures(sql);
  usuarios.dueno = await crearCuenta(dueno);
  usuarios.otra = await crearCuenta(otra);

  const [categoria] = await sql`
    insert into public.categories (slug, name, position)
    values ('test-fixture-auth', 'Test fixture category', 9)
    returning id`;
  ids.categoria = categoria!.id;
  const [producto] = await sql`
    insert into public.products (slug, name, category_id, option_names)
    values ('test-fixture-auth', 'Test fixture draft', ${ids.categoria}, '{Talle}')
    returning id`;
  ids.borrador = producto!.id;
  const [variante] = await sql`
    insert into public.variants (product_id, option_values, price_centavos, stock)
    values (${ids.borrador}, '{S}', 100, 7)
    returning id`;
  ids.variante = variante!.id;
  const [marca] = await sql`
    insert into public.marcas (nombre) values ('Test fixture marca auth')
    returning id`;
  ids.marca = marca!.id;
  const [imagen] = await sql`
    insert into public.imagenes_producto (producto_id, ruta)
    values (${ids.borrador}, ${archivos.borrador})
    returning id`;
  ids.imagen = imagen!.id;

  for (const destino of Object.values(archivos)) {
    const { error } = await subir(admin, destino);
    if (error) throw error;
  }
});

// La fila de administrador es única: se deja puesta antes de cada grupo que la
// necesita y se borra al terminar.
async function soloElDueno() {
  await sql`delete from private.administradores`;
  await registrarDueno();
}

afterAll(async () => {
  await sql`delete from private.administradores`;
  await removeFixtures(sql);
  if (subidos.length > 0) await admin.storage.from(BUCKET).remove(subidos);
  for (const id of Object.values(usuarios)) {
    if (id) await admin.auth.admin.deleteUser(id);
  }
  await sql.end();
});

/** Lo que puede hacer authenticated en public, columna por columna. */
const AUTHENTICATED = (() => {
  const columnas = (permiso: string, tabla: string, nombres: string) =>
    nombres.split(" ").map((columna) => `${permiso} ${tabla}.${columna}`);
  return [
    ...columnas(
      "SELECT",
      "categories",
      "id slug name position padre_id es_principal",
    ),
    ...columnas("INSERT", "categories", "id slug name position padre_id"),
    ...columnas("UPDATE", "categories", "name"),
    "DELETE categories",
    ...columnas(
      "SELECT",
      "products",
      "id slug name description category_id subcategoria_id " +
        "categoria_es_principal marca_id status option_names position " +
        "version costo_centavos",
    ),
    ...columnas(
      "INSERT",
      "products",
      "id slug name description category_id subcategoria_id marca_id status " +
        "option_names position costo_centavos",
    ),
    // slug solo completa el que falta: un disparador impide cambiarlo.
    ...columnas(
      "UPDATE",
      "products",
      "slug name description category_id subcategoria_id marca_id status " +
        "option_names position version costo_centavos",
    ),
    ...columnas(
      "SELECT",
      "variants",
      "id product_id option_values price_centavos stock in_stock is_active " +
        "position",
    ),
    ...columnas(
      "INSERT",
      "variants",
      "product_id option_values price_centavos stock is_active position",
    ),
    ...columnas(
      "UPDATE",
      "variants",
      "option_values price_centavos stock is_active position",
    ),
    ...columnas("SELECT", "marcas", "id nombre"),
    ...columnas("INSERT", "marcas", "id nombre"),
    ...columnas("UPDATE", "marcas", "nombre"),
    "DELETE marcas",
    ...columnas(
      "SELECT",
      "imagenes_producto",
      "id producto_id ruta texto_alternativo posicion",
    ),
    ...columnas(
      "INSERT",
      "imagenes_producto",
      "producto_id ruta texto_alternativo posicion",
    ),
    ...columnas("UPDATE", "imagenes_producto", "texto_alternativo posicion"),
    "DELETE imagenes_producto",
  ].sort();
})();

describe("los permisos", () => {
  it("concede a authenticated exactamente estas columnas", async () => {
    expect(await privilegios(sql, "authenticated")).toEqual(AUTHENTICATED);
  });

  async function funciones(rol: string): Promise<string[]> {
    const rows = await sql`
      select n.nspname || '.' || p.proname as funcion from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private')
        and has_schema_privilege(${rol}, n.oid, 'USAGE')
        and has_function_privilege(${rol}, p.oid, 'EXECUTE')
      order by funcion`;
    return rows.map((row) => row.funcion as string);
  }

  it.each([
    [
      "authenticated",
      [
        "private.direccion_libre",
        "private.es_administrador",
        "private.faltantes",
        "public.cambiar_estado_producto",
        "public.es_dueno",
        "public.guardar_producto",
      ],
    ],
    ["anon", ["private.is_visible"]],
    ["service_role", []],
  ])("permite a %s ejecutar solo sus funciones", async (rol, esperadas) => {
    expect(await funciones(rol)).toEqual(esperadas);
  });

  it.each(["anon", "authenticated", "service_role"])(
    "no concede a %s nada sobre la tabla de administradores",
    async (rol) => {
      const [row] = await sql`
        select has_table_privilege(${rol}, 'private.administradores',
          'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') as alguno`;

      expect(row!.alguno).toBe(false);
    },
  );
});

describe("la fila de administrador", () => {
  beforeAll(soloElDueno);

  it("admite una sola cuenta", async () => {
    await expect(
      sql`insert into private.administradores (usuario_id)
          values (${usuarios.otra})`,
    ).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
  });

  it("no admite esquivar el límite con unico = false", async () => {
    await expect(
      sql`insert into private.administradores (usuario_id, unico)
          values (${usuarios.otra}, false)`,
    ).rejects.toMatchObject({ code: CHECK_VIOLATION });
  });

  it("dice a cada cuenta si es la del dueño", async () => {
    expect((await dueno.rpc("es_dueno")).data).toBe(true);
    expect((await otra.rpc("es_dueno")).data).toBe(false);
    expect((await publico.rpc("es_dueno")).error?.code).toBe(PERMISSION_DENIED);
  });
});

describe("el dueño", () => {
  beforeAll(soloElDueno);

  it("lee un borrador con su estado y su stock", async () => {
    const { data, error } = await dueno
      .from("products")
      .select("status, variants(stock, is_active)")
      .eq("id", ids.borrador);

    expect(error).toBeNull();
    expect(data).toEqual([
      { status: "draft", variants: [{ stock: 7, is_active: true }] },
    ]);
  });

  it("crea un producto de la tienda, con variantes, y lo publica", async () => {
    const id = randomUUID();

    const alta = await dueno.from("products").insert({
      id,
      slug: "test-fixture-auth-alta",
      name: "Test fixture alta",
      description: "A fictional product.",
      category_id: ids.categoria,
      marca_id: ids.marca,
    });
    const variante = await dueno
      .from("variants")
      .insert({ product_id: id, price_centavos: 500, stock: 2 });
    const publicacion = await dueno
      .from("products")
      .update({ status: "published" })
      .eq("id", id)
      .select("status");

    expect(alta.error).toBeNull();
    expect(variante.error).toBeNull();
    expect(publicacion.data).toEqual([{ status: "published" }]);
    const [guardado] = await sql`
      select origin from public.products where id = ${id}`;
    expect(guardado!.origin).toBe("store");
  });

  it("cambia el stock de una variante", async () => {
    const { data, error } = await dueno
      .from("variants")
      .update({ stock: 8 })
      .eq("id", ids.variante)
      .select("stock");

    expect(error).toBeNull();
    expect(data).toEqual([{ stock: 8 }]);
  });

  const filas: [string, string, () => Record<string, string>][] = [
    ["marcas", "nombre", () => ({ id: randomUUID(), nombre: "Test fixture m" })],
    [
      "categories",
      "name",
      () => ({
        id: randomUUID(),
        slug: "test-fixture-auth-sub",
        name: "Test fixture sub",
        padre_id: ids.categoria,
      }),
    ],
  ];

  it.each(filas)("crea, renombra y borra en %s", async (tabla, columna, fila) => {
    const nueva = fila();

    const alta = await dueno.from(tabla).insert(nueva);
    const cambio = await dueno
      .from(tabla)
      .update({ [columna]: "Test fixture renombrada" })
      .eq("id", nueva.id)
      .select("id");
    const baja = await dueno.from(tabla).delete().eq("id", nueva.id).select("id");

    expect(alta.error).toBeNull();
    expect(cambio.data).toEqual([{ id: nueva.id }]);
    expect(baja.data).toEqual([{ id: nueva.id }]);
  });

  it("agrega, describe y quita el registro de una imagen", async () => {
    const alta = await dueno
      .from("imagenes_producto")
      .insert({ producto_id: ids.borrador, ruta: ruta(), posicion: 1 })
      .select("id")
      .single();
    const id = alta.data?.id as string;
    const cambio = await dueno
      .from("imagenes_producto")
      .update({ texto_alternativo: "Test fixture view" })
      .eq("id", id)
      .select("texto_alternativo");
    const baja = await dueno
      .from("imagenes_producto")
      .delete()
      .eq("id", id)
      .select("id");

    expect(alta.error).toBeNull();
    expect(cambio.data).toEqual([{ texto_alternativo: "Test fixture view" }]);
    expect(baja.data).toEqual([{ id }]);
  });

  it.each(["products", "variants"])("no puede borrar de %s", async (tabla) => {
    const id = tabla === "products" ? ids.borrador : ids.variante;

    const { error } = await dueno.from(tabla).delete().eq("id", id);

    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("no puede elegir ni cambiar el origen de un producto", async () => {
    const alta = await dueno
      .from("products")
      .insert({ name: "Test fixture demo", origin: "demo" });
    const cambio = await dueno
      .from("products")
      .update({ origin: "demo" })
      .eq("id", ids.borrador);

    expect(alta.error?.code).toBe(PERMISSION_DENIED);
    expect(cambio.error?.code).toBe(PERMISSION_DENIED);
  });
});

const TABLAS = [
  "categories",
  "products",
  "variants",
  "marcas",
  "imagenes_producto",
] as const;
type Tabla = (typeof TABLAS)[number];

const altas: Record<Tabla, () => object> = {
  categories: () => ({ slug: "test-fixture-ajena", name: "Test fixture ajena" }),
  products: () => ({ name: "Test fixture ajena" }),
  variants: () => ({
    product_id: ids.borrador,
    option_values: ["XL"],
    price_centavos: 100,
  }),
  marcas: () => ({ nombre: "Test fixture ajena" }),
  imagenes_producto: () => ({ producto_id: ids.borrador, ruta: ruta() }),
};
const cambios: Record<Tabla, object> = {
  categories: { name: "Test fixture cambiada" },
  products: { status: "archived" },
  variants: { stock: 0 },
  marcas: { nombre: "Test fixture cambiada" },
  imagenes_producto: { posicion: 5 },
};
const filaDe = (tabla: Tabla) =>
  ({
    categories: ids.categoria,
    products: ids.borrador,
    variants: ids.variante,
    marcas: ids.marca,
    imagenes_producto: ids.imagen,
  })[tabla];

const guardado = async (tabla: Tabla) => [
  ...(await sql`select * from ${sql(`public.${tabla}`)} order by id`),
];

// Otra cuenta autenticada, y el dueño cuando ya no está registrado, tienen los
// mismos permisos por columna: solo las políticas los detienen.
function sinAcceso(cliente: SupabaseClient) {
  it.each(TABLAS)("no lee %s", async (tabla) => {
    expect(await guardado(tabla)).not.toEqual([]);

    const answer = await cliente.from(tabla).select("id");

    expect(answer).toMatchObject({ error: null, data: [] });
  });

  it.each(TABLAS)("no inserta en %s", async (tabla) => {
    const antes = await guardado(tabla);

    const { error } = await cliente.from(tabla).insert(altas[tabla]());

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await guardado(tabla)).toEqual(antes);
  });

  it.each(TABLAS)("no cambia %s", async (tabla) => {
    const antes = await guardado(tabla);

    const { data, error } = await cliente
      .from(tabla)
      .update(cambios[tabla])
      .eq("id", filaDe(tabla))
      .select("id");

    expect(error).toBeNull();
    expect(data).toEqual([]);
    expect(await guardado(tabla)).toEqual(antes);
  });

  // Sin política que lo impida, el borrado quitaría la fila o fallaría por una
  // clave foránea; en los dos casos la prueba falla.
  it.each(["imagenes_producto", "marcas", "categories"] as const)(
    "no borra de %s",
    async (tabla) => {
      const antes = await guardado(tabla);

      const { data, error } = await cliente
        .from(tabla)
        .delete()
        .eq("id", filaDe(tabla))
        .select("id");

      expect(error).toBeNull();
      expect(data).toEqual([]);
      expect(await guardado(tabla)).toEqual(antes);
    },
  );

  it("no descarga la foto de un borrador", async () => {
    const { data, error } = await cliente.storage
      .from(BUCKET)
      .download(archivos.borrador);

    expect(data).toBeNull();
    expect(error).not.toBeNull();
    expect(await existe(archivos.borrador)).toBe(true);
  });

  it("no sube fotos, ni directamente ni con una URL firmada", async () => {
    const destino = ruta();

    const directa = await subir(cliente, destino);
    const firmada = await cliente.storage
      .from(BUCKET)
      .createSignedUploadUrl(destino);

    expect(directa.error).toMatchObject({ statusCode: "403" });
    expect(firmada.data).toBeNull();
    expect(await existe(destino)).toBe(false);
  });

  it("no borra un archivo sin uso", async () => {
    await cliente.storage.from(BUCKET).remove([archivos.sinUso]);

    expect(await existe(archivos.sinUso)).toBe(true);
  });
}

describe("una cuenta que no es la del dueño", () => {
  beforeAll(soloElDueno);
  sinAcceso(otra);
});

describe("el dueño sin su fila de administrador", () => {
  beforeAll(async () => {
    await sql`delete from private.administradores`;
  });

  it("deja de ser el dueño con la misma sesión", async () => {
    expect((await dueno.rpc("es_dueno")).data).toBe(false);
  });

  sinAcceso(dueno);

  it("no afecta lo que ve el público", async () => {
    const { data, error } = await publico.from("categories").select("id");

    expect(error).toBeNull();
    expect(data?.map((row) => row.id)).toContain(ids.categoria);
  });
});

describe("los archivos del dueño", () => {
  beforeAll(soloElDueno);

  it("descarga la foto de un borrador", async () => {
    const { data, error } = await dueno.storage
      .from(BUCKET)
      .download(archivos.borrador);

    expect(error).toBeNull();
    expect(Buffer.from(await data!.arrayBuffer())).toEqual(contenido);
  });

  it("sube una foto de la tienda", async () => {
    const destino = ruta();

    expect((await subir(dueno, destino)).error).toBeNull();
    expect(await existe(destino)).toBe(true);
  });

  it("permite subir con una URL firmada sin entregar la sesión", async () => {
    const destino = ruta();

    const firmada = await dueno.storage
      .from(BUCKET)
      .createSignedUploadUrl(destino);
    expect(firmada.error).toBeNull();
    const subida = await publico.storage
      .from(BUCKET)
      .uploadToSignedUrl(destino, firmada.data!.token, contenido, png);
    if (!subida.error) subidos.push(destino);

    expect(subida.error).toBeNull();
    expect(await existe(destino)).toBe(true);
  });

  it.each([
    ["con origen de muestra", () => ruta("sample")],
    ["con origen demo", () => ruta("demo")],
    ["con un nombre que no es un hash", () => "store/foto.png"],
  ])("no sube un archivo %s", async (_case, destinoDe) => {
    const destino = destinoDe();

    const { error } = await subir(dueno, destino);

    expect(error).toMatchObject({ statusCode: "403" });
    expect(await existe(destino)).toBe(false);
  });

  it("no reemplaza un archivo guardado", async () => {
    const { error } = await dueno.storage
      .from(BUCKET)
      .update(archivos.sinUso, Buffer.from("Test fixture other"), png);

    expect(error).not.toBeNull();
    const { data } = await admin.storage.from(BUCKET).download(archivos.sinUso);
    expect(Buffer.from(await data!.arrayBuffer())).toEqual(contenido);
  });

  it.each([
    ["referenciado", () => archivos.borrador],
    ["de muestra sin uso", () => archivos.muestra],
  ])("no borra un archivo %s", async (_case, destino) => {
    await dueno.storage.from(BUCKET).remove([destino()]);

    expect(await existe(destino())).toBe(true);
  });

  it("borra un archivo de la tienda sin uso", async () => {
    const { error } = await dueno.storage
      .from(BUCKET)
      .remove([archivos.sinUso]);

    expect(error).toBeNull();
    expect(await existe(archivos.sinUso)).toBe(false);
  });
});

describe("el público", () => {
  it("no sube ni borra archivos", async () => {
    const destino = ruta();

    const subida = await subir(publico, destino);
    await publico.storage.from(BUCKET).remove([archivos.muestra]);

    expect(subida.error).toMatchObject({ statusCode: "403" });
    expect(await existe(destino)).toBe(false);
    expect(await existe(archivos.muestra)).toBe(true);
  });
});
