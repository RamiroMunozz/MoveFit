import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { connect, removeFixtures } from "./support";

const sql = connect();

afterEach(() => removeFixtures(sql));
afterAll(() => sql.end());

/** La escritura debe fallar exactamente en esta restricción o índice. */
async function expectRejected(write: PromiseLike<unknown>, constraint: string) {
  await expect(Promise.resolve(write)).rejects.toHaveProperty(
    "constraint_name",
    constraint,
  );
}

const uniqueSlug = () => `test-fixture-${randomUUID()}`;

interface ProductValues {
  slug?: string | null;
  description?: string;
  categoryId?: string | null;
  status?: string;
  origin?: string;
  optionNames?: string;
}

async function insertCategory(slug = uniqueSlug(), origin = "store") {
  const [row] = await sql`
    insert into public.categories (slug, name, origin)
    values (${slug}, 'Test fixture category', ${origin})
    returning id`;
  return row.id as string;
}

// Los arreglos se escriben como literales, así una prueba define cualquier forma.
async function insertProduct(values: ProductValues = {}) {
  const [row] = await sql`
    insert into public.products
      (slug, name, description, category_id, status, origin, option_names)
    values (
      ${values.slug ?? null}, 'Test fixture product',
      ${values.description ?? ""}, ${values.categoryId ?? null},
      ${values.status ?? "draft"}, ${values.origin ?? "store"},
      ${values.optionNames ?? "{}"}::text::text[])
    returning id`;
  return row.id as string;
}

interface VariantValues {
  optionValues?: string;
  price?: string;
  stock?: string;
  isActive?: boolean;
}

async function insertVariant(
  productId: string,
  values: VariantValues = {},
  run = sql,
) {
  const [row] = await run`
    insert into public.variants
      (product_id, option_values, price_centavos, stock, is_active)
    values (
      ${productId}, ${values.optionValues ?? "{}"}::text::text[],
      ${values.price ?? "100"}::numeric, ${values.stock ?? "1"}::numeric,
      ${values.isActive ?? true})
    returning id, in_stock`;
  return row as unknown as { id: string; in_stock: boolean };
}

describe("status y origin", () => {
  it.each(["draft", "archived"])("acepta el status %s", async (status) => {
    await expect(insertProduct({ status })).resolves.toEqual(expect.any(String));
  });

  it("rechaza un status desconocido", async () => {
    await expectRejected(
      insertProduct({ status: "hidden" }),
      "products_status_check",
    );
  });

  it.each(["store", "sample", "demo"])("acepta el origin %s", async (origin) => {
    await expect(insertProduct({ origin })).resolves.toEqual(expect.any(String));
  });

  it("rechaza un origin de producto desconocido", async () => {
    await expectRejected(
      insertProduct({ origin: "panel" }),
      "products_origin_check",
    );
  });

  it("rechaza un origin de categoría desconocido", async () => {
    await expectRejected(
      insertCategory(uniqueSlug(), "panel"),
      "categories_origin_check",
    );
  });

  it("trata una fila agregada sin origin como ingresada a mano", async () => {
    const [row] = await sql`
      insert into public.products (name) values ('Test fixture product')
      returning origin`;

    expect(row.origin).toBe("store");
  });
});

describe("precio y stock", () => {
  it.each(["0", "9007199254740991"])("acepta el precio %s", async (price) => {
    const product = await insertProduct();
    const { id } = await insertVariant(product, { price });
    const [row] = await sql`
      select price_centavos from public.variants where id = ${id}`;

    expect(row.price_centavos).toBe(price);
  });

  it.each(["100.5", "-1", "9007199254740992", "NaN", "Infinity"])(
    "rechaza el precio %s",
    async (price) => {
      const product = await insertProduct();

      await expectRejected(
        insertVariant(product, { price }),
        "variants_price_check",
      );
    },
  );

  it.each([
    ["0", false],
    ["1", true],
    ["1000000", true],
  ])("acepta el stock %s y deriva la disponibilidad", async (stock, inStock) => {
    const product = await insertProduct();

    await expect(insertVariant(product, { stock })).resolves.toHaveProperty(
      "in_stock",
      inStock,
    );
  });

  it.each(["1.5", "-1", "1000001", "NaN"])(
    "rechaza el stock %s",
    async (stock) => {
      const product = await insertProduct();

      await expectRejected(
        insertVariant(product, { stock }),
        "variants_stock_check",
      );
    },
  );
});

describe("arreglos de opciones", () => {
  const INVALID = ["{a,b,c}", "{NULL}", '{a,""}', "{{a},{b}}"];

  it.each(["{}", "{a}", "{a,b}"])("acepta %s", async (literal) => {
    const product = await insertProduct({ optionNames: literal });

    await expect(
      insertVariant(product, { optionValues: literal }),
    ).resolves.toHaveProperty("id");
  });

  it.each(INVALID)("rechaza los nombres de opción %s", async (optionNames) => {
    await expectRejected(
      insertProduct({ optionNames }),
      "products_option_names_check",
    );
  });

  it.each(INVALID)("rechaza los valores de opción %s", async (optionValues) => {
    const product = await insertProduct();

    await expectRejected(
      insertVariant(product, { optionValues }),
      "variants_option_values_check",
    );
  });
});

describe("combinaciones activas", () => {
  it.each(["{S,Negro}", "{}"])(
    "rechaza una segunda variante activa con %s",
    async (optionValues) => {
      const product = await insertProduct();
      await insertVariant(product, { optionValues });

      await expectRejected(
        insertVariant(product, { optionValues }),
        "variants_active_combination",
      );
    },
  );

  it("permite que las variantes inactivas repitan una combinación", async () => {
    const product = await insertProduct();
    await insertVariant(product, { optionValues: "{S}" });

    await expect(
      insertVariant(product, { optionValues: "{S}", isActive: false }),
    ).resolves.toHaveProperty("id");
  });
});

describe("slugs y categorías", () => {
  const BAD_SLUGS = ["", "Remera", "a b", "a_b", "-a", "a-", "a--b"];

  it.each(BAD_SLUGS)("rechaza el slug de producto %j", async (slug) => {
    await expectRejected(insertProduct({ slug }), "products_slug_format");
  });

  it.each(BAD_SLUGS)("rechaza el slug de categoría %j", async (slug) => {
    await expectRejected(insertCategory(slug), "categories_slug_format");
  });

  it("rechaza un slug de producto repetido", async () => {
    const slug = uniqueSlug();
    await insertProduct({ slug });

    await expectRejected(insertProduct({ slug }), "products_slug_key");
  });

  it("rechaza un slug de categoría repetido", async () => {
    const slug = uniqueSlug();
    await insertCategory(slug);

    await expectRejected(insertCategory(slug), "categories_slug_key");
  });

  it("permite varios borradores sin slug", async () => {
    await insertProduct();

    await expect(insertProduct()).resolves.toEqual(expect.any(String));
  });

  it("rechaza una categoría que no existe", async () => {
    await expectRejected(
      insertProduct({ categoryId: randomUUID() }),
      "products_categoria_principal",
    );
  });
});

describe("subcategorías", () => {
  async function insertSubcategory(padre: string, slug = uniqueSlug()) {
    const [row] = await sql`
      insert into public.categories (slug, name, padre_id)
      values (${slug}, 'Test fixture category', ${padre})
      returning id`;
    return row!.id as string;
  }

  const assign = (category: string | null, subcategoria: string | null) => sql`
    insert into public.products (name, category_id, subcategoria_id)
    values ('Test fixture product', ${category}, ${subcategoria})`;

  it("acepta un producto en una subcategoría de su categoría", async () => {
    const padre = await insertCategory();

    await expect(
      assign(padre, await insertSubcategory(padre)),
    ).resolves.toHaveProperty("count", 1);
  });

  it("rechaza una subcategoría de otra categoría", async () => {
    const ajena = await insertSubcategory(await insertCategory());

    await expectRejected(
      assign(await insertCategory(), ajena),
      "products_subcategoria",
    );
  });

  it("rechaza una categoría principal como subcategoría", async () => {
    await expectRejected(
      assign(await insertCategory(), await insertCategory()),
      "products_subcategoria",
    );
  });

  it("rechaza una subcategoría como categoría del producto", async () => {
    const hija = await insertSubcategory(await insertCategory());

    await expectRejected(assign(hija, null), "products_categoria_principal");
  });

  it("rechaza una subcategoría sin categoría", async () => {
    const hija = await insertSubcategory(await insertCategory());

    await expectRejected(
      assign(null, hija),
      "products_subcategoria_con_categoria",
    );
  });

  it("rechaza un segundo nivel", async () => {
    const hija = await insertSubcategory(await insertCategory());

    await expectRejected(insertSubcategory(hija), "categorias_un_nivel");
  });

  it("rechaza que una categoría con subcategorías pase a ser una", async () => {
    const padre = await insertCategory();
    await insertSubcategory(padre);
    const otra = await insertCategory();

    await expectRejected(
      sql`update public.categories set padre_id = ${otra} where id = ${padre}`,
      "categorias_un_nivel",
    );
  });

  it("no permite esquivar el límite de un nivel", async () => {
    const hija = await insertSubcategory(await insertCategory());

    await expectRejected(
      sql`
        insert into public.categories (slug, name, padre_id, padre_es_principal)
        values (${uniqueSlug()}, 'Test fixture category', ${hija}, false)`,
      "categorias_padre_es_principal",
    );
  });

  it("rechaza un slug repetido entre subcategorías hermanas", async () => {
    const padre = await insertCategory();
    const slug = uniqueSlug();
    await insertSubcategory(padre, slug);

    await expectRejected(
      insertSubcategory(padre, slug),
      "categories_slug_key",
    );
  });

  it("acepta el mismo slug bajo otra categoría", async () => {
    const slug = uniqueSlug();
    await insertSubcategory(await insertCategory(), slug);

    await expect(
      insertSubcategory(await insertCategory(), slug),
    ).resolves.toEqual(expect.any(String));
  });
});

describe("marcas", () => {
  const insertMarca = (nombre: string, origen = "store") => sql`
    insert into public.marcas (nombre, origen) values (${nombre}, ${origen})`;

  it("rechaza un nombre repetido sin distinguir mayúsculas", async () => {
    await insertMarca("Test fixture Marca");

    await expectRejected(
      insertMarca("TEST FIXTURE MARCA"),
      "marcas_nombre_unico",
    );
  });

  it("rechaza un nombre en blanco", async () => {
    await expectRejected(insertMarca("  "), "marcas_nombre_no_vacio");
  });

  it("rechaza un origen desconocido", async () => {
    await expectRejected(
      insertMarca("Test fixture Marca", "panel"),
      "marcas_origen_check",
    );
  });

  it("trata una marca agregada sin origen como ingresada a mano", async () => {
    const [row] = await sql`
      insert into public.marcas (nombre) values ('Test fixture Marca')
      returning origen`;

    expect(row?.origen).toBe("store");
  });
});

describe("imágenes", () => {
  const HASH = "0123456789abcdef".repeat(4);

  const insertImage = async (
    ruta: string,
    textoAlternativo: string | null = null,
  ) => {
    const producto = await insertProduct();
    const [row] = await sql`
      insert into public.imagenes_producto (producto_id, ruta, texto_alternativo)
      values (${producto}, ${ruta}, ${textoAlternativo})
      returning posicion, producto_id`;
    return row!;
  };

  it.each([`store/${HASH}.jpg`, `sample/${HASH}.png`, `demo/${HASH}.webp`])(
    "acepta la ruta %s",
    async (ruta) => {
      await expect(insertImage(ruta)).resolves.toMatchObject({ posicion: 0 });
    },
  );

  it.each([
    ["otro origen", `panel/${HASH}.png`],
    ["un nombre que no es un hash", "sample/foto.png"],
    ["un hash en mayúsculas", `sample/${HASH.toUpperCase()}.png`],
    ["un SVG", `sample/${HASH}.svg`],
    ["la extensión jpeg", `sample/${HASH}.jpeg`],
    ["una subcarpeta", `sample/x/${HASH}.png`],
    ["texto antes", `x/sample/${HASH}.png`],
    ["texto después", `sample/${HASH}.png.exe`],
  ])("rechaza una ruta con %s", async (_case, ruta) => {
    await expectRejected(insertImage(ruta), "imagenes_producto_ruta_formato");
  });

  it("rechaza un texto alternativo en blanco", async () => {
    await expectRejected(
      insertImage(`sample/${HASH}.png`, "  "),
      "imagenes_producto_texto_no_vacio",
    );
  });

  it("borra los registros de imagen junto con su producto", async () => {
    const { producto_id } = await insertImage(`sample/${HASH}.png`);

    await sql`delete from public.products where id = ${producto_id}`;

    const rows = await sql`
      select id from public.imagenes_producto where producto_id = ${producto_id}`;
    expect([...rows]).toEqual([]);
  });
});

describe("identificadores y orden", () => {
  // Guarda: nada reescribe un id.
  it("conserva el id de la variante al desactivarla y reactivarla", async () => {
    const product = await insertProduct();
    const { id } = await insertVariant(product);

    await sql`update public.variants set is_active = false where id = ${id}`;
    await sql`update public.variants set is_active = true where id = ${id}`;

    const rows = await sql`
      select id, is_active from public.variants where product_id = ${product}`;
    expect(rows).toEqual([{ id, is_active: true }]);
  });

  // Guarda: las lecturas ordenan por la columna position.
  it("ordena por la posición guardada, no por nombre ni inserción", async () => {
    await sql`
      insert into public.products (name, position) values
        ('Test fixture A', 3), ('Test fixture C', 1), ('Test fixture B', 2)`;

    const rows = await sql`
      select name from public.products
      where name like 'Test fixture%' order by position, id`;

    expect(rows.map((row) => row.name)).toEqual([
      "Test fixture C",
      "Test fixture B",
      "Test fixture A",
    ]);
  });
});

describe("borradores y publicación", () => {
  async function publishedValues(optionNames = "{}"): Promise<ProductValues> {
    return {
      slug: uniqueSlug(),
      description: "A fictional product.",
      categoryId: await insertCategory(),
      status: "published",
      optionNames,
    };
  }

  it("acepta un borrador solo con nombre", async () => {
    const [row] = await sql`
      insert into public.products (name) values ('Test fixture product')
      returning slug, description, category_id, status, option_names`;

    expect(row).toEqual({
      slug: null,
      description: "",
      category_id: null,
      status: "draft",
      option_names: [],
    });
  });

  // Se guarda, y las reglas de acceso lo ocultan.
  it("acepta un producto publicado completo sin variantes", async () => {
    await expect(insertProduct(await publishedValues())).resolves.toEqual(
      expect.any(String),
    );
  });

  it.each([
    ["slug", { slug: null }],
    ["categoría", { categoryId: null }],
    ["descripción", { description: "" }],
    ["una descripción que no esté en blanco", { description: " \n\t " }],
  ])("rechaza un producto publicado sin %s", async (_, missing) => {
    const values = { ...(await publishedValues()), ...missing };

    await expectRejected(insertProduct(values), "products_published_complete");
  });

  it.each(["{}", "{S,Negro}"])(
    "rechaza una variante activa con %s en un producto publicado de una opción",
    async (optionValues) => {
      const product = await insertProduct(await publishedValues("{Talle}"));

      await expectRejected(
        insertVariant(product, { optionValues }),
        "variants_match_options",
      );
    },
  );

  it("verifica los valores de opción al confirmar, no en cada sentencia", async () => {
    const product = await insertProduct(await publishedValues("{Talle}"));
    await insertVariant(product, { optionValues: "{S}" });

    // Debe poder agregarse una opción y sus valores en una sola transacción.
    await sql.begin(async (tx) => {
      await tx`
        update public.products set option_names = '{Talle,Color}'
        where id = ${product}`;
      await tx`
        update public.variants set option_values = '{S,Negro}'
        where product_id = ${product}`;
    });

    const [row] = await sql`
      select option_values from public.variants where product_id = ${product}`;
    expect(row.option_values).toEqual(["S", "Negro"]);
  });

  it("rechaza cambiar solo las opciones de un producto publicado", async () => {
    const product = await insertProduct(await publishedValues("{Talle}"));
    await insertVariant(product, { optionValues: "{S}" });

    await expectRejected(
      sql`update public.products set option_names = '{}' where id = ${product}`,
      "variants_match_options",
    );
  });

  it("rechaza publicar un borrador cuyas variantes no coinciden", async () => {
    const values = await publishedValues("{Talle}");
    const product = await insertProduct({ ...values, status: "draft" });
    await insertVariant(product);

    await expectRejected(
      sql`update public.products set status = 'published' where id = ${product}`,
      "variants_match_options",
    );
  });

  it("acepta una variante inactiva con la forma anterior", async () => {
    const product = await insertProduct(await publishedValues("{Talle}"));

    await expect(
      insertVariant(product, { isActive: false }),
    ).resolves.toHaveProperty("id");
  });

  it("rechaza activar una variante con la forma anterior", async () => {
    const product = await insertProduct(await publishedValues("{Talle}"));
    const { id } = await insertVariant(product, { isActive: false });

    await expectRejected(
      sql`update public.variants set is_active = true where id = ${id}`,
      "variants_match_options",
    );
  });
});

describe("categorías principales", () => {
  // La posición de una categoría de muestra es su lugar en la lista.
  it("vienen con la migración y coinciden con el catálogo de muestra", async () => {
    const rows = await sql`
      select slug, name, position, origin from public.categories
      where name not like 'Test fixture%' and padre_id is null
      order by position, id`;

    expect([...rows]).toEqual(
      sampleCatalog.categories.map(({ slug, name }, position) => ({
        slug,
        name,
        position,
        origin: "store",
      })),
    );
  });
});

// Guarda estructural: una migración posterior que olvide un revoke o una
// política falla aquí.
describe("privilegios", () => {
  // Todo lo que anon puede hacer en el esquema public, columna por columna.
  const ANON = [
    ...["es_principal", "id", "name", "padre_id", "position", "slug"].map(
      (c) => `SELECT categories.${c}`,
    ),
    ...["id", "posicion", "producto_id", "ruta", "texto_alternativo"].map(
      (c) => `SELECT imagenes_producto.${c}`,
    ),
    ...["id", "nombre"].map((c) => `SELECT marcas.${c}`),
    ...[
      "categoria_es_principal",
      "category_id",
      "description",
      "id",
      "marca_id",
      "name",
      "option_names",
      "origin",
      "position",
      "slug",
      "subcategoria_id",
    ].map((c) => `SELECT products.${c}`),
    ...[
      "id",
      "in_stock",
      "option_values",
      "position",
      "price_centavos",
      "product_id",
    ].map((c) => `SELECT variants.${c}`),
  ].sort();

  // Privilegios efectivos, incluidos los heredados de PUBLIC.
  async function privileges(role: string): Promise<string[]> {
    const rows = await sql`
      with relations as (
        select c.oid, c.relname, c.relkind from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S')
      )
      select privilege || ' ' || r.relname || '.' || a.attname as granted
      from relations r
      join pg_attribute a
        on a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped
      cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES'])
        as privilege
      where r.relkind <> 'S'
        and has_column_privilege(${role}, r.oid, a.attnum, privilege)
      union all
      -- Privilegios que solo existen para una tabla completa.
      select privilege || ' ' || r.relname
      from relations r
      cross join unnest(array['DELETE', 'TRUNCATE', 'TRIGGER', 'MAINTAIN'])
        as privilege
      where r.relkind <> 'S' and has_table_privilege(${role}, r.oid, privilege)
      union all
      select privilege || ' ' || r.relname
      from relations r
      cross join unnest(array['USAGE', 'SELECT', 'UPDATE']) as privilege
      where r.relkind = 'S'
        and has_sequence_privilege(${role}, r.oid, privilege)`;
    return rows.map((row) => row.granted as string).sort();
  }

  it("tiene seguridad por filas en todas las tablas de public", async () => {
    const rows = await sql`
      select c.relname, c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
      order by c.relname`;

    expect(rows.map((row) => row.relname)).toEqual(
      expect.arrayContaining([
        "categories",
        "imagenes_producto",
        "marcas",
        "products",
        "variants",
      ]),
    );
    expect(rows.filter((row) => !row.relrowsecurity)).toEqual([]);
  });

  it("concede a anon exactamente las columnas públicas", async () => {
    expect(await privileges("anon")).toEqual(ANON);
  });

  it.each(["authenticated", "service_role"])(
    "no concede nada a %s",
    async (role) => {
      expect(await privileges(role)).toEqual([]);
    },
  );

  it("no expone a anon ninguna función del esquema public", async () => {
    const rows = await sql`
      select p.proname from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')`;

    expect([...rows]).toEqual([]);
  });

  it("solo permite a anon ejecutar la función de visibilidad en el esquema private", async () => {
    const rows = await sql`
      select p.proname, p.prosecdef, p.proconfig from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private'
        and has_function_privilege('anon', p.oid, 'EXECUTE')`;

    expect([...rows]).toEqual([
      { proname: "is_visible", prosecdef: true, proconfig: ['search_path=""'] },
    ]);
  });
});
