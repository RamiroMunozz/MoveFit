import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect, env, removeFixtures } from "./support";

// Todo pasa por la API con la clave publicable, como lo haría un atacante. La
// conexión directa solo prepara datos y prueba que existen: una respuesta vacía
// significa "denegado" y no "inexistente".
const sql = connect();
const visitor = createClient(env.supabaseUrl, env.publishableKey, {
  auth: { persistSession: false },
});

const TABLES = ["categories", "products", "variants"] as const;
type Table = (typeof TABLES)[number];

const STOCK = 4321;
const MAX_PRICE = 9007199254740991;
const PERMISSION_DENIED = "42501";

const ids = {
  category: "",
  published: "",
  draft: "",
  archived: "",
  allInactive: "",
  variant: { available: "", soldOut: "", inactive: "" },
  hiddenVariant: { draft: "", archived: "", allInactive: "" },
};

async function addProduct(key: string, status: string): Promise<string> {
  const [row] = await sql`
    insert into public.products
      (slug, name, description, category_id, status, option_names)
    values (${`test-fixture-${key}`}, ${`Test fixture ${key}`},
      'A fictional product.', ${ids.category}, ${status}, '{Talle}')
    returning id`;
  return row.id as string;
}

async function addVariant(
  product: string,
  value: string,
  { stock = 1, price = 100, isActive = true } = {},
): Promise<string> {
  const [row] = await sql`
    insert into public.variants
      (product_id, option_values, price_centavos, stock, is_active)
    values (${product}, ${`{${value}}`}::text::text[], ${String(price)}::numeric,
      ${stock}, ${isActive})
    returning id`;
  return row.id as string;
}

beforeAll(async () => {
  await removeFixtures(sql);
  const [category] = await sql`
    insert into public.categories (slug, name, position)
    values ('test-fixture-access', 'Test fixture category', 9)
    returning id`;
  ids.category = category.id;

  ids.published = await addProduct("published", "published");
  ids.variant.available = await addVariant(ids.published, "S", {
    stock: STOCK,
    price: MAX_PRICE,
  });
  ids.variant.soldOut = await addVariant(ids.published, "M", { stock: 0 });
  ids.variant.inactive = await addVariant(ids.published, "L", {
    isActive: false,
  });
  ids.draft = await addProduct("draft", "draft");
  ids.hiddenVariant.draft = await addVariant(ids.draft, "S");
  ids.archived = await addProduct("archived", "archived");
  ids.hiddenVariant.archived = await addVariant(ids.archived, "S");
  ids.allInactive = await addProduct("all-inactive", "published");
  ids.hiddenVariant.allInactive = await addVariant(ids.allInactive, "S", {
    isActive: false,
  });
});

afterAll(async () => {
  await removeFixtures(sql);
  await sql.end();
});

async function stored(table: Table, id: string) {
  const rows = await sql`select * from ${sql(`public.${table}`)} where id = ${id}`;
  return [...rows];
}

describe("datos publicados", () => {
  it("permite a un visitante leer las categorías", async () => {
    const { data, error } = await visitor
      .from("categories")
      .select("id, slug, name, position")
      .eq("id", ids.category);

    expect(error).toBeNull();
    expect(data).toEqual([
      {
        id: ids.category,
        slug: "test-fixture-access",
        name: "Test fixture category",
        position: 9,
      },
    ]);
  });

  it("permite a un visitante leer un producto publicado", async () => {
    const { data, error } = await visitor
      .from("products")
      .select(
        "id, slug, name, description, category_id, option_names, position, origin",
      )
      .eq("id", ids.published);

    expect(error).toBeNull();
    expect(data).toEqual([
      {
        id: ids.published,
        slug: "test-fixture-published",
        name: "Test fixture published",
        description: "A fictional product.",
        category_id: ids.category,
        option_names: ["Talle"],
        position: 0,
        origin: "store",
      },
    ]);
  });

  it("permite a un visitante leer las variantes activas, con disponibilidad", async () => {
    const { data, error } = await visitor
      .from("variants")
      .select("id, product_id, option_values, price_centavos, in_stock, position")
      .eq("product_id", ids.published)
      .order("price_centavos", { ascending: false });

    expect(error).toBeNull();
    expect(data).toEqual([
      {
        id: ids.variant.available,
        product_id: ids.published,
        option_values: ["S"],
        // Un número JSON, exacto hasta el mayor precio que acepta la tabla.
        price_centavos: MAX_PRICE,
        in_stock: true,
        position: 0,
      },
      {
        id: ids.variant.soldOut,
        product_id: ids.published,
        option_values: ["M"],
        price_centavos: 100,
        in_stock: false,
        position: 0,
      },
    ]);
  });
});

describe("datos ocultos", () => {
  it.each(["draft", "archived", "allInactive"] as const)(
    "oculta el producto %s y sus variantes",
    async (state) => {
      expect(await stored("products", ids[state])).toHaveLength(1);
      expect(await stored("variants", ids.hiddenVariant[state])).toHaveLength(1);

      const product = await visitor
        .from("products")
        .select("id")
        .eq("id", ids[state]);
      const variants = await visitor
        .from("variants")
        .select("id")
        .eq("product_id", ids[state]);

      expect(product).toMatchObject({ error: null, data: [] });
      expect(variants).toMatchObject({ error: null, data: [] });
    },
  );

  it("oculta una variante inactiva de un producto publicado", async () => {
    expect(await stored("variants", ids.variant.inactive)).toHaveLength(1);

    const answer = await visitor
      .from("variants")
      .select("id")
      .eq("id", ids.variant.inactive);

    expect(answer).toMatchObject({ error: null, data: [] });
  });

  it("sin filtro, devuelve solo el producto de prueba visible", async () => {
    const { data } = await visitor.from("products").select("id, slug");

    expect(
      data?.filter(({ slug }) => slug?.startsWith("test-fixture-")),
    ).toEqual([{ id: ids.published, slug: "test-fixture-published" }]);
  });

  it.each([
    ["products", "status"],
    ["variants", "is_active"],
    ["categories", "origin"],
  ])("deniega la lectura de %s.%s", async (table, column) => {
    const { data, error } = await visitor.from(table).select(column);

    expect(data).toBeNull();
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe("stock exacto", () => {
  const attempts = {
    "una selección": () => visitor.from("variants").select("stock"),
    "un filtro": () => visitor.from("variants").select("id").eq("stock", STOCK),
    "un filtro por rango": () =>
      visitor.from("variants").select("id").gt("stock", STOCK - 1),
    "un orden": () => visitor.from("variants").select("id").order("stock"),
    "todas las columnas": () => visitor.from("variants").select("*"),
    "una selección desde el producto": () =>
      visitor.from("products").select("id, variants(stock)"),
  };

  it.each(Object.entries(attempts))("no se puede leer mediante %s", async (_, attempt) => {
    const { data, error } = await attempt();

    expect(data).toBeNull();
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it.each(["categories", "products"])(
    "no puede leer %s con todas las columnas",
    async (table) => {
      const { data, error } = await visitor.from(table).select("*");

      expect(data).toBeNull();
      expect(error?.code).toBe(PERMISSION_DENIED);
    },
  );

  it("informa una variante como no disponible cuando su stock llega a cero", async () => {
    const availability = async () =>
      (
        await visitor
          .from("variants")
          .select("in_stock")
          .eq("id", ids.variant.available)
      ).data;

    expect(await availability()).toEqual([{ in_stock: true }]);
    await sql`
      update public.variants set stock = 0 where id = ${ids.variant.available}`;
    expect(await availability()).toEqual([{ in_stock: false }]);
  });
});

describe("la función auxiliar de visibilidad", () => {
  // Guarda: la API no expone el esquema private.
  it.each([
    ["public", "PGRST202"],
    ["private", "PGRST106"],
  ])("no se puede invocar a través del esquema %s", async (schema, code) => {
    const { data, error } = await visitor
      .schema(schema)
      .rpc("is_visible", { target: ids.published });

    expect(data).toBeNull();
    expect(error?.code).toBe(code);
  });
});

describe("marcas", () => {
  const marcas = {
    visible: "",
    draft: "",
    archived: "",
    allInactive: "",
    unused: "",
  };
  const HIDDEN = ["draft", "archived", "allInactive", "unused"] as const;

  beforeAll(async () => {
    for (const key of Object.keys(marcas) as (keyof typeof marcas)[]) {
      const [row] = await sql`
        insert into public.marcas (nombre)
        values (${`Test fixture marca ${key}`})
        returning id`;
      marcas[key] = row!.id as string;
    }
    for (const [product, marca] of [
      [ids.published, marcas.visible],
      [ids.draft, marcas.draft],
      [ids.archived, marcas.archived],
      [ids.allInactive, marcas.allInactive],
    ] as const) {
      await sql`
        update public.products set marca_id = ${marca} where id = ${product}`;
    }
  });

  const storedMarca = async (id: string) => [
    ...(await sql`select * from public.marcas where id = ${id}`),
  ];

  it("permite leer la marca de un producto visible", async () => {
    const own = await visitor
      .from("marcas")
      .select("id, nombre")
      .eq("id", marcas.visible);
    const embedded = await visitor
      .from("products")
      .select("marca:marcas(nombre)")
      .eq("id", ids.published);

    expect(own.data).toEqual([
      { id: marcas.visible, nombre: "Test fixture marca visible" },
    ]);
    expect(embedded.data).toEqual([
      { marca: { nombre: "Test fixture marca visible" } },
    ]);
  });

  it.each(HIDDEN)("oculta la marca del caso %s", async (key) => {
    expect(await storedMarca(marcas[key])).toHaveLength(1);

    const answer = await visitor
      .from("marcas")
      .select("id")
      .eq("id", marcas[key]);

    expect(answer).toMatchObject({ error: null, data: [] });
  });

  it.each(["origen", "*"])("deniega la lectura de %s", async (columns) => {
    const { data, error } = await visitor.from("marcas").select(columns);

    expect(data).toBeNull();
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("no puede insertar, actualizar ni borrar marcas", async () => {
    const all = async () => [
      ...(await sql`select * from public.marcas order by id`),
    ];
    const before = await all();

    const insert = await visitor
      .from("marcas")
      .insert({ nombre: "Test fixture marca nueva" });
    const update = await visitor
      .from("marcas")
      .update({ nombre: "Test fixture marca cambiada" })
      .eq("id", marcas.visible);
    // Sin productos que la usen: solo los permisos pueden impedir el borrado.
    const remove = await visitor
      .from("marcas")
      .delete()
      .eq("id", marcas.unused);

    expect(insert.error?.code).toBe(PERMISSION_DENIED);
    expect(update.error?.code).toBe(PERMISSION_DENIED);
    expect(remove.error?.code).toBe(PERMISSION_DENIED);
    expect(await all()).toEqual(before);
  });
});

describe("subcategorías", () => {
  let subcategoria = "";

  beforeAll(async () => {
    const [row] = await sql`
      insert into public.categories (slug, name, padre_id)
      values ('test-fixture-sub', 'Test fixture subcategory', ${ids.category})
      returning id`;
    subcategoria = row!.id as string;
  });

  it("permite leer una subcategoría y su categoría superior", async () => {
    const { data, error } = await visitor
      .from("categories")
      .select("slug, padre_id")
      .eq("id", subcategoria);

    expect(error).toBeNull();
    expect(data).toEqual([
      { slug: "test-fixture-sub", padre_id: ids.category },
    ]);
  });

  it.each(["origin", "padre_es_principal"])(
    "deniega la lectura de %s",
    async (column) => {
      const { data, error } = await visitor.from("categories").select(column);

      expect(data).toBeNull();
      expect(error?.code).toBe(PERMISSION_DENIED);
    },
  );

  it("no puede insertar, cambiar ni borrar subcategorías", async () => {
    const all = async () => [
      ...(await sql`select * from public.categories order by id`),
    ];
    const before = await all();

    const insert = await visitor.from("categories").insert({
      slug: "test-fixture-sub-nueva",
      name: "Test fixture nueva",
      padre_id: ids.category,
    });
    const update = await visitor
      .from("categories")
      .update({ name: "Test fixture cambiada", padre_id: null })
      .eq("id", subcategoria);
    // Sin productos que la usen: solo los permisos pueden impedir el borrado.
    const remove = await visitor
      .from("categories")
      .delete()
      .eq("id", subcategoria);

    expect(insert.error?.code).toBe(PERMISSION_DENIED);
    expect(update.error?.code).toBe(PERMISSION_DENIED);
    expect(remove.error?.code).toBe(PERMISSION_DENIED);
    expect(await all()).toEqual(before);
  });
});

describe("registros de imagen", () => {
  const images = { published: "", draft: "", archived: "", allInactive: "" };
  const HIDDEN = ["draft", "archived", "allInactive"] as const;
  const ruta = (digit: number) => `sample/${String(digit).repeat(64)}.png`;

  beforeAll(async () => {
    const keys = Object.keys(images) as (keyof typeof images)[];
    for (const [digit, key] of keys.entries()) {
      const [row] = await sql`
        insert into public.imagenes_producto
          (producto_id, ruta, texto_alternativo, posicion)
        values (${ids[key]}, ${ruta(digit)}, 'Test fixture view', 2)
        returning id`;
      images[key] = row!.id as string;
    }
  });

  const storedImage = async (id: string) => [
    ...(await sql`select * from public.imagenes_producto where id = ${id}`),
  ];

  it("permite leer las imágenes de un producto visible", async () => {
    const { data, error } = await visitor
      .from("imagenes_producto")
      .select("id, producto_id, ruta, texto_alternativo, posicion")
      .eq("producto_id", ids.published);

    expect(error).toBeNull();
    expect(data).toEqual([
      {
        id: images.published,
        producto_id: ids.published,
        ruta: ruta(0),
        texto_alternativo: "Test fixture view",
        posicion: 2,
      },
    ]);
  });

  it.each(HIDDEN)("oculta la imagen del producto %s", async (key) => {
    expect(await storedImage(images[key])).toHaveLength(1);

    const answer = await visitor
      .from("imagenes_producto")
      .select("id")
      .eq("id", images[key]);

    expect(answer).toMatchObject({ error: null, data: [] });
  });

  it("no puede insertar, actualizar ni borrar registros", async () => {
    const all = async () => [
      ...(await sql`select * from public.imagenes_producto order by id`),
    ];
    const before = await all();

    const insert = await visitor
      .from("imagenes_producto")
      .insert({ producto_id: ids.published, ruta: ruta(9) });
    const update = await visitor
      .from("imagenes_producto")
      .update({ ruta: ruta(9) })
      .eq("id", images.published);
    const remove = await visitor
      .from("imagenes_producto")
      .delete()
      .eq("id", images.published);

    expect(insert.error?.code).toBe(PERMISSION_DENIED);
    expect(update.error?.code).toBe(PERMISSION_DENIED);
    expect(remove.error?.code).toBe(PERMISSION_DENIED);
    expect(await all()).toEqual(before);
  });
});

describe("escrituras", () => {
  const rows: Record<Table, { id: () => string; insert: () => object }> = {
    categories: {
      id: () => ids.category,
      insert: () => ({ slug: "test-fixture-new", name: "Test fixture new" }),
    },
    products: {
      id: () => ids.published,
      insert: () => ({ name: "Test fixture new" }),
    },
    variants: {
      id: () => ids.variant.soldOut,
      insert: () => ({
        product_id: ids.published,
        option_values: ["XL"],
        price_centavos: 100,
      }),
    },
  };
  const count = async (table: Table) =>
    (await sql`select count(*) from ${sql(`public.${table}`)}`)[0].count;

  it.each(TABLES)("no puede insertar en %s", async (table) => {
    const before = await count(table);

    const { error } = await visitor.from(table).insert(rows[table].insert());

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await count(table)).toBe(before);
  });

  it.each(TABLES)("no puede actualizar %s", async (table) => {
    const before = await stored(table, rows[table].id());

    const { error } = await visitor
      .from(table)
      .update({ position: 7 })
      .eq("id", rows[table].id());

    expect(before).toHaveLength(1);
    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await stored(table, rows[table].id())).toEqual(before);
  });

  // Primero los hijos, para que un borrado que funcione por error no afecte en
  // cascada al caso siguiente.
  it.each([...TABLES].reverse())("no puede borrar de %s", async (table) => {
    const before = await stored(table, rows[table].id());

    const { error } = await visitor
      .from(table)
      .delete()
      .eq("id", rows[table].id());

    expect(before).toHaveLength(1);
    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await stored(table, rows[table].id())).toEqual(before);
  });
});
