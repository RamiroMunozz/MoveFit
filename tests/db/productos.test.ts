import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connect, env, removeFixtures } from "./support";

// Guardar y cambiar el estado de un producto, por la API y con cuentas reales.
// La conexión directa solo prepara datos y comprueba qué quedó guardado.
const sql = connect();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.supabaseUrl, env.secretKey, options);
const nuevoCliente = () =>
  createClient(env.supabaseUrl, env.publishableKey, options);
const publico = nuevoCliente();
const dueno = nuevoCliente();
const otra = nuevoCliente();

const PERMISSION_DENIED = "42501";
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";

const usuarios = { dueno: "", otra: "" };
const ids = { categoria: "", otraCategoria: "", subcategoriaAjena: "" };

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

async function crearCategoria(slug: string, padre: string | null = null) {
  const [row] = await sql`
    insert into public.categories (slug, name, position, padre_id)
    values (${slug}, 'Test fixture category', 9, ${padre})
    returning id`;
  return row!.id as string;
}

async function soloElDueno() {
  await sql`delete from private.administradores`;
  await sql`
    insert into private.administradores (usuario_id) values (${usuarios.dueno})`;
}

beforeAll(async () => {
  await removeFixtures(sql);
  usuarios.dueno = await crearCuenta(dueno);
  usuarios.otra = await crearCuenta(otra);
  ids.categoria = await crearCategoria("test-fixture-productos");
  ids.otraCategoria = await crearCategoria("test-fixture-productos-otra");
  ids.subcategoriaAjena = await crearCategoria(
    "test-fixture-productos-sub",
    ids.otraCategoria,
  );
});

beforeEach(soloElDueno);

afterAll(async () => {
  await sql`delete from private.administradores`;
  await removeFixtures(sql);
  for (const id of Object.values(usuarios)) {
    if (id) await admin.auth.admin.deleteUser(id);
  }
  await sql.end();
});

/** Datos de un borrador válido; el nombre y la dirección no se repiten. */
function datos(cambios: Record<string, unknown> = {}) {
  const sufijo = randomUUID();
  return {
    nombre: `Test fixture ${sufijo}`,
    slug: `test-fixture-${sufijo}`,
    descripcion: "A fictional product.",
    categoria_id: ids.categoria,
    subcategoria_id: null,
    marca_id: null,
    precio: 1500000,
    costo: null,
    stock: 3,
    ...cambios,
  };
}

const guardar = (
  id: string,
  version: number | null,
  valores: object,
  cliente = dueno,
) =>
  cliente.rpc("guardar_producto", {
    p_id: id,
    p_version: version,
    p_datos: valores,
  });

const cambiarEstado = (
  id: string,
  version: number,
  estado: string,
  cliente = dueno,
) =>
  cliente.rpc("cambiar_estado_producto", {
    p_id: id,
    p_version: version,
    p_estado: estado,
  });

/** Un borrador nuevo creado con la función, en su versión 1. */
async function crear(cambios: Record<string, unknown> = {}) {
  const id = randomUUID();
  const valores = datos(cambios);
  const { error } = await guardar(id, null, valores);
  expect(error).toBeNull();
  return { id, valores };
}

/** Lo guardado, sin pasar por los permisos. */
async function leer(id: string) {
  const [producto] = await sql`
    select slug, name, description, category_id, status, origin, version,
      costo_centavos
    from public.products where id = ${id}`;
  const variantes = await sql`
    select option_values, price_centavos, stock, is_active
    from public.variants where product_id = ${id}
    order by position, option_values`;
  return producto
    ? ({ ...producto, variantes: [...variantes] } as Record<string, unknown>)
    : null;
}

/** El producto, con sus variantes, que no se crean con la función. */
async function crearConOpciones() {
  const id = randomUUID();
  await sql`
    insert into public.products
      (id, slug, name, description, category_id, option_names)
    values (${id}, ${`test-fixture-${id}`}, 'Test fixture options',
      'A fictional product.', ${ids.categoria}, '{Talle}')`;
  await sql`
    insert into public.variants
      (product_id, option_values, price_centavos, stock, is_active, position)
    values (${id}, '{S}', 100, 7, true, 0), (${id}, '{M}', 200, 2, true, 1),
      (${id}, '{L}', 300, 1, false, 2)`;
  return id;
}

const negocio = (message: string) =>
  expect.objectContaining({ code: "P0001", message });

describe("guardar_producto: alta", () => {
  it("crea un borrador de la tienda con una sola variante", async () => {
    const id = randomUUID();
    const valores = datos({ costo: 900000 });

    const { data, error } = await guardar(id, null, valores);

    expect(error).toBeNull();
    expect(data).toEqual({ id, slug: valores.slug, version: 1 });
    expect(await leer(id)).toEqual({
      slug: valores.slug,
      name: valores.nombre,
      description: "A fictional product.",
      category_id: ids.categoria,
      status: "draft",
      origin: "store",
      version: 1,
      costo_centavos: "900000",
      variantes: [
        {
          option_values: [],
          price_centavos: "1500000",
          stock: "3",
          is_active: true,
        },
      ],
    });
  });

  it("guarda sin precio ni costo, que quedan sin cargar y no en cero", async () => {
    const { id } = await crear({ precio: null, costo: null });

    expect(await leer(id)).toMatchObject({
      costo_centavos: null,
      variantes: [{ price_centavos: null }],
    });
  });

  it("repetida con el mismo id devuelve el producto ya creado", async () => {
    const { id, valores } = await crear();
    const antes = await leer(id);

    const { data, error } = await guardar(id, null, datos({ stock: 99 }));

    expect(error).toBeNull();
    expect(data).toEqual({ id, slug: valores.slug, version: 1 });
    expect(await leer(id)).toEqual(antes);
  });

  it("enviada dos veces a la vez crea un solo producto", async () => {
    const id = randomUUID();
    const valores = datos();

    const respuestas = await Promise.all([
      guardar(id, null, valores),
      guardar(id, null, valores),
    ]);

    expect(respuestas.map(({ error }) => error)).toEqual([null, null]);
    expect((await leer(id))?.variantes).toHaveLength(1);
  });

  it("agrega un número a una dirección ya ocupada", async () => {
    const valores = datos();
    const direcciones: string[] = [];

    for (let vez = 0; vez < 3; vez++) {
      const { data, error } = await guardar(randomUUID(), null, valores);
      expect(error).toBeNull();
      direcciones.push(data.slug);
    }

    expect(direcciones).toEqual([
      valores.slug,
      `${valores.slug}-2`,
      `${valores.slug}-3`,
    ]);
  });

  it("no deja nada si falla la variante", async () => {
    const id = randomUUID();

    const { error } = await guardar(id, null, datos({ stock: 1_000_001 }));

    expect(error?.code).toBe(CHECK_VIOLATION);
    expect(await leer(id)).toBeNull();
  });

  it.each([
    ["precio", { precio: -1 }],
    ["precio con fracción", { precio: 100.5 }],
    ["costo", { costo: -1 }],
    ["costo con fracción", { costo: 100.5 }],
  ])("rechaza un %s no válido sin crear nada", async (_caso, cambios) => {
    const id = randomUUID();

    const { error } = await guardar(id, null, datos(cambios));

    expect(error?.code).toBe(CHECK_VIOLATION);
    expect(await leer(id)).toBeNull();
  });
});

describe("el orden de los productos nuevos", () => {
  const posicion = async (id: string) =>
    (await sql`select position from public.products where id = ${id}`)[0]!
      .position as number;

  /** Los ids pedidos, en el orden en que los lee el panel y la tienda. */
  async function enOrden(cliente: SupabaseClient, buscados: string[]) {
    const { data, error } = await cliente
      .from("products")
      .select("id")
      .order("position")
      .order("id")
      .in("id", buscados);
    expect(error).toBeNull();
    return data!.map(({ id }) => id);
  }

  it("pone cada alta antes de todos los demás, para el dueño y el público", async () => {
    const primero = await crear();
    const segundo = await crear();
    const tercero = await crear();
    const altas = [primero.id, segundo.id, tercero.id];
    for (const id of altas) await cambiarEstado(id, 1, "published");
    const masNuevoPrimero = [tercero.id, segundo.id, primero.id];

    expect(await enOrden(dueno, altas)).toEqual(masNuevoPrimero);
    expect(await enOrden(publico, altas)).toEqual(masNuevoPrimero);
    const [fila] = await sql`
      select min(position) as menor from public.products
      where id <> ${tercero.id}`;
    expect(await posicion(tercero.id)).toBeLessThan(fila!.menor as number);
  });

  it("no cambia la posición al editar, publicar ni repetir el alta", async () => {
    const { id, valores } = await crear();
    await crear();
    const antes = await posicion(id);

    await guardar(id, null, valores);
    await guardar(id, 1, datos({ stock: 9 }));
    await cambiarEstado(id, 2, "published");

    expect(await posicion(id)).toBe(antes);
  });

  it("respeta la posición escrita en una inserción directa", async () => {
    const { data, error } = await dueno
      .from("products")
      .insert({ name: "Test fixture ubicado", position: 7 })
      .select("id")
      .single();

    expect(error).toBeNull();
    expect(await posicion(data!.id)).toBe(7);
  });
});

describe("guardar_producto: edición", () => {
  it("cambia los datos, sube la versión y conserva la dirección", async () => {
    const { id, valores } = await crear();

    const { data, error } = await guardar(
      id,
      1,
      datos({ precio: 200000, costo: 50000, stock: 9 }),
    );

    expect(error).toBeNull();
    expect(data).toEqual({ id, slug: valores.slug, version: 2 });
    expect(await leer(id)).toMatchObject({
      slug: valores.slug,
      version: 2,
      costo_centavos: "50000",
      variantes: [{ price_centavos: "200000", stock: "9" }],
    });
  });

  it("rechaza una versión desactualizada sin cambiar nada", async () => {
    const { id } = await crear();
    await guardar(id, 1, datos({ stock: 4 }));
    const antes = await leer(id);

    const { error } = await guardar(id, 1, datos({ stock: 5 }));

    expect(error).toEqual(negocio("version_desactualizada"));
    expect(await leer(id)).toEqual(antes);
  });

  it("acepta uno solo de dos guardados simultáneos", async () => {
    const { id } = await crear();

    const respuestas = await Promise.all([
      guardar(id, 1, datos({ stock: 4 })),
      guardar(id, 1, datos({ stock: 5 })),
    ]);

    expect(
      respuestas.map(({ error }) => error?.message ?? "guardado").sort(),
    ).toEqual(["guardado", "version_desactualizada"]);
    expect((await leer(id))?.version).toBe(2);
  });

  it("rechaza como desactualizado un producto que ya no existe", async () => {
    const id = randomUUID();

    const { error } = await guardar(id, 1, datos());

    expect(error).toEqual(negocio("version_desactualizada"));
    expect(await leer(id)).toBeNull();
  });

  it("no deja nada a medias si falla la última escritura", async () => {
    const { id } = await crear();
    const antes = await leer(id);

    const { error } = await guardar(
      id,
      1,
      datos({ precio: 1, stock: 1, subcategoria_id: ids.subcategoriaAjena }),
    );

    expect(error?.code).toBe(FOREIGN_KEY_VIOLATION);
    expect(await leer(id)).toEqual(antes);
  });

  it("aplica el precio a todas las variantes y no toca el stock con opciones", async () => {
    const id = await crearConOpciones();

    const { error } = await guardar(id, 1, datos({ precio: 500, stock: 50 }));

    expect(error).toBeNull();
    expect((await leer(id))?.variantes).toEqual([
      { option_values: ["S"], price_centavos: "500", stock: "7", is_active: true },
      { option_values: ["M"], price_centavos: "500", stock: "2", is_active: true },
      { option_values: ["L"], price_centavos: "500", stock: "1", is_active: false },
    ]);
  });

  it("crea la variante que le falta a un producto sin opciones", async () => {
    const id = randomUUID();
    await sql`
      insert into public.products (id, slug, name)
      values (${id}, ${`test-fixture-${id}`}, 'Test fixture no variant')`;

    const { error } = await guardar(id, 1, datos({ precio: 700, stock: 2 }));

    expect(error).toBeNull();
    expect((await leer(id))?.variantes).toEqual([
      { option_values: [], price_centavos: "700", stock: "2", is_active: true },
    ]);
  });

  it("completa la dirección de un borrador que no la tiene", async () => {
    const { valores } = await crear();
    const id = randomUUID();
    await sql`
      insert into public.products (id, name)
      values (${id}, 'Test fixture no slug')`;

    const { data, error } = await guardar(id, 1, valores);

    expect(error).toBeNull();
    expect(data.slug).toBe(`${valores.slug}-2`);
    expect((await leer(id))?.slug).toBe(`${valores.slug}-2`);
  });

  it("no permite al dueño cambiar una dirección ya asignada", async () => {
    const { id, valores } = await crear();

    const { error } = await dueno
      .from("products")
      .update({ slug: `${valores.slug}-otra` })
      .eq("id", id);

    expect(error?.code).toBe(CHECK_VIOLATION);
    expect((await leer(id))?.slug).toBe(valores.slug);
  });
});

describe("un producto publicado", () => {
  async function publicado() {
    const { id, valores } = await crear();
    const { error } = await cambiarEstado(id, 1, "published");
    expect(error).toBeNull();
    return { id, valores };
  }

  it("se sigue pudiendo guardar mientras cumpla las reglas", async () => {
    const { id } = await publicado();

    const { error } = await guardar(id, 2, datos({ stock: 0 }));

    expect(error).toBeNull();
    expect(await leer(id)).toMatchObject({ status: "published", version: 3 });
  });

  it.each([
    [{ precio: null }, ["precio"]],
    [{ descripcion: "  " }, ["descripcion"]],
    [
      { nombre: " ", descripcion: "", categoria_id: null, precio: null },
      ["nombre", "descripcion", "categoria", "precio"],
    ],
  ])("rechaza el guardado %j diciendo qué falta", async (cambios, faltantes) => {
    const { id } = await publicado();
    const antes = await leer(id);

    const { error } = await guardar(id, 2, datos(cambios));

    expect(error).toEqual(negocio("no_publicable"));
    expect(JSON.parse(error!.details)).toEqual({ faltantes });
    expect(await leer(id)).toEqual(antes);
  });

  it("no admite quitar el precio con una escritura directa", async () => {
    const { id } = await publicado();

    await expect(
      sql`update public.variants set price_centavos = null
          where product_id = ${id}`,
    ).rejects.toMatchObject({ constraint_name: "variants_published_price" });
  });

  it("no admite publicar sin precio con una escritura directa", async () => {
    const { id } = await crear({ precio: null });

    await expect(
      sql`update public.products set status = 'published' where id = ${id}`,
    ).rejects.toMatchObject({ constraint_name: "variants_published_price" });
  });
});

describe("cambiar_estado_producto", () => {
  const visible = async (id: string) =>
    (await publico.from("products").select("id").eq("id", id)).data?.length;

  it("publica, archiva y restaura como borrador, subiendo la versión", async () => {
    const { id } = await crear();

    expect((await cambiarEstado(id, 1, "published")).data).toBe(2);
    expect(await visible(id)).toBe(1);
    expect((await cambiarEstado(id, 2, "archived")).data).toBe(3);
    expect(await visible(id)).toBe(0);
    expect((await cambiarEstado(id, 3, "draft")).data).toBe(4);

    expect(await leer(id)).toMatchObject({ status: "draft", version: 4 });
  });

  it("archiva un borrador", async () => {
    const { id } = await crear();

    const { error } = await cambiarEstado(id, 1, "archived");

    expect(error).toBeNull();
    expect((await leer(id))?.status).toBe("archived");
  });

  it.each([
    ["draft", "draft"],
    ["published", "draft"],
    ["published", "published"],
    ["archived", "published"],
    ["archived", "archived"],
  ])("no pasa de %s a %s", async (desde, hacia) => {
    const { id } = await crear();
    await sql`update public.products set status = ${desde} where id = ${id}`;

    const { error } = await cambiarEstado(id, 1, hacia);

    expect(error).toEqual(negocio("transicion_no_valida"));
    expect(await leer(id)).toMatchObject({ status: desde, version: 1 });
  });

  it("rechaza una versión desactualizada", async () => {
    const { id } = await crear();
    await guardar(id, 1, datos());

    const { error } = await cambiarEstado(id, 1, "published");

    expect(error).toEqual(negocio("version_desactualizada"));
    expect((await leer(id))?.status).toBe("draft");
  });

  it.each([
    [{ precio: null }, ["precio"]],
    [{ descripcion: "" }, ["descripcion"]],
    [{ descripcion: "", precio: null }, ["descripcion", "precio"]],
    [{ categoria_id: null }, ["categoria"]],
  ])("no publica %j y dice qué falta", async (cambios, faltantes) => {
    const { id } = await crear(cambios);

    const { error } = await cambiarEstado(id, 1, "published");

    expect(error).toEqual(negocio("no_publicable"));
    expect(JSON.parse(error!.details)).toEqual({ faltantes });
    expect(await leer(id)).toMatchObject({ status: "draft", version: 1 });
  });

  it("no publica un producto sin variantes activas", async () => {
    const { id } = await crear();
    await sql`
      update public.variants set is_active = false where product_id = ${id}`;

    const { error } = await cambiarEstado(id, 1, "published");

    expect(JSON.parse(error!.details)).toEqual({ faltantes: ["variante"] });
  });
});

describe("el costo y la versión", () => {
  it.each(["costo_centavos", "version"])(
    "no se leen ni se filtran con acceso público: %s",
    async (columna) => {
      const { id } = await crear({ costo: 123456 });
      await cambiarEstado(id, 1, "published");

      const lectura = await publico.from("products").select(columna);
      const filtro = await publico
        .from("products")
        .select("id")
        .eq(columna, 123456);

      expect(lectura.error?.code).toBe(PERMISSION_DENIED);
      expect(filtro.error?.code).toBe(PERMISSION_DENIED);
    },
  );

  it("los lee el dueño y no otra cuenta", async () => {
    const { id } = await crear({ costo: 123456 });

    const propia = await dueno
      .from("products")
      .select("costo_centavos, version")
      .eq("id", id);
    const ajena = await otra
      .from("products")
      .select("costo_centavos, version")
      .eq("id", id);

    expect(propia.data).toEqual([{ costo_centavos: 123456, version: 1 }]);
    expect(ajena).toMatchObject({ error: null, data: [] });
  });
});

describe("quién puede guardar", () => {
  async function intentos(cliente: SupabaseClient) {
    const { id } = await crear();
    const antes = await leer(id);
    const nuevo = randomUUID();
    const respuestas = [
      await guardar(nuevo, null, datos(), cliente),
      await guardar(id, 1, datos({ stock: 0 }), cliente),
      await cambiarEstado(id, 1, "archived", cliente),
    ];
    return { id, nuevo, antes, errores: respuestas.map(({ error }) => error) };
  }

  async function sinCambios({
    id,
    nuevo,
    antes,
  }: Awaited<ReturnType<typeof intentos>>) {
    expect(await leer(id)).toEqual(antes);
    expect(await leer(nuevo)).toBeNull();
  }

  it("rechaza al público antes de ejecutar", async () => {
    const resultado = await intentos(publico);

    expect(resultado.errores.map((error) => error?.code)).toEqual(
      Array(3).fill(PERMISSION_DENIED),
    );
    await sinCambios(resultado);
  });

  it("rechaza a otra cuenta como no autorizada", async () => {
    const resultado = await intentos(otra);

    expect(resultado.errores).toEqual(
      Array(3).fill(negocio("no_autorizado")),
    );
    await sinCambios(resultado);
  });

  it("rechaza al dueño retirado", async () => {
    const { id } = await crear();
    await sql`delete from private.administradores`;

    const { error } = await cambiarEstado(id, 1, "archived");

    expect(error).toEqual(negocio("no_autorizado"));
    expect((await leer(id))?.status).toBe("draft");
  });
});
