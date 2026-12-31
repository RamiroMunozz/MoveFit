import { spawnSync } from "node:child_process";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createSupabaseCatalog } from "@/adapters/supabase/catalog";
import { createSupabaseClient } from "@/adapters/supabase/client";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogSeed } from "@/domain/catalog/record";
import {
  handEnteredNames,
  replaceCatalog,
  seedCatalog,
} from "../../scripts/catalog/store";
import { UNREACHABLE_MESSAGE } from "../../scripts/catalog/env";
import { describeCatalogRepository } from "../contract/catalog-repository.contract";
import setup from "./global-setup";
import { connect, env, removeFixtures } from "./support";

// Las filas de origen "store" creadas aquí tienen nombres que empiezan con "Test
// fixture", así removeFixtures las borra incluso tras una prueba fallida.
const sql = connect();

beforeAll(() => removeFixtures(sql));
afterAll(async () => {
  await removeFixtures(sql);
  await replaceCatalog(sql, sampleCatalog);
  await sql.end();
});

describeCatalogRepository("supabase", async (seed) => {
  await replaceCatalog(sql, seed);
  return createSupabaseCatalog(
    createSupabaseClient({
      url: env.supabaseUrl,
      publishableKey: env.publishableKey,
    }),
  );
});

/** Todas las filas guardadas, para probar que nada se borró ni cambió. */
async function everything() {
  return {
    categories: [...(await sql`select * from public.categories order by id`)],
    products: [...(await sql`select * from public.products order by id`)],
    variants: [...(await sql`select * from public.variants order by id`)],
    marcas: [...(await sql`select * from public.marcas order by id`)],
  };
}

async function addProduct(name: string, origin = "store", slug: string | null = null) {
  const [row] = await sql`
    insert into public.products (name, origin, slug)
    values (${name}, ${origin}, ${slug})
    returning id`;
  await sql`
    insert into public.variants (product_id, price_centavos, stock)
    values (${row.id}, 100, 3)`;
}

function addMarca(nombre: string, origen = "store") {
  return sql`
    insert into public.marcas (nombre, origen) values (${nombre}, ${origen})`;
}

/** Asigna una marca guardada a un producto. */
function useMarca(product: string, marca: string) {
  return sql`
    update public.products set marca_id =
      (select id from public.marcas where nombre = ${marca})
    where name = ${product}`;
}

/** Cada producto con su marca y el origen de la marca. */
async function productBrands() {
  const rows = await sql`
    select p.slug, m.nombre, m.origen
    from public.products p
    left join public.marcas m on m.id = p.marca_id
    where p.slug is not null
    order by p.position, p.id`;
  return rows.map((row) => [row.slug, row.nombre, row.origen]);
}

function addCategory() {
  return sql`
    insert into public.categories (slug, name, position)
    values ('test-fixture-hand-added', 'Test fixture category', 9)`;
}

function addSubcategory(
  padre: string,
  slug: string,
  name: string,
  position: number,
  origin = "store",
) {
  return sql`
    insert into public.categories (slug, name, position, origin, padre_id)
    select ${slug}, ${name}, ${position}, ${origin}, id from public.categories
    where slug = ${padre} and padre_id is null`;
}

// removeFixtures no reconoce todos estos nombres.
async function removeStoreSubcategories() {
  await sql`delete from public.products where name like 'Test fixture%'`;
  await sql`
    update public.products set subcategoria_id = null
    where subcategoria_id in (select id from public.categories
      where padre_id is not null and origin = 'store')`;
  await sql`
    delete from public.categories
    where padre_id is not null and origin = 'store'`;
}

/** Asigna una subcategoría guardada, y su categoría, a un producto. */
function useSubcategory(product: string, padre: string, slug: string) {
  return sql`
    update public.products p
    set category_id = s.padre_id, subcategoria_id = s.id
    from public.categories s
    join public.categories c on c.id = s.padre_id
    where p.name = ${product} and c.slug = ${padre} and s.slug = ${slug}`;
}

/** Categoría, slug, nombre, posición y origen de cada subcategoría. */
async function subcategorias() {
  const rows = await sql`
    select c.slug as padre, s.slug, s.name, s.position, s.origin
    from public.categories s
    join public.categories c on c.id = s.padre_id
    order by c.position, s.position, s.id`;
  return rows.map((r) => [r.padre, r.slug, r.name, r.position, r.origin]);
}

/** Cada producto en una subcategoría, con el origen de esta. */
async function productSubcategories() {
  const rows = await sql`
    select p.slug, s.slug as subcategoria, s.origin
    from public.products p
    join public.categories s on s.id = p.subcategoria_id
    order by p.position, p.id`;
  return rows.map((row) => [row.slug, row.subcategoria, row.origin]);
}

/** El catálogo de muestra con un producto más, que la base rechaza. */
const brokenSeed: CatalogSeed = {
  ...sampleCatalog,
  products: [
    ...sampleCatalog.products,
    {
      ...sampleCatalog.products[0]!,
      slug: "test-fixture-broken",
      name: "Test fixture broken",
      variants: [
        {
          id: "5a000000-0000-4000-8000-0000000000ff",
          optionValues: ["Vainilla", "2 kg"],
          priceCentavos: -1,
          stock: 1,
          isActive: true,
        },
      ],
    },
  ],
};

describe("el escritor del catálogo", () => {
  beforeAll(() => replaceCatalog(sql, sampleCatalog));
  afterEach(() => removeFixtures(sql));

  it("escribe el catálogo de muestra, con las categorías principales como filas store", async () => {
    const rows = await sql`
      select slug, position, origin from public.categories
      where padre_id is null order by position`;
    const [counts] = await sql`
      select count(*)::int as products,
        count(*) filter (where origin = 'sample')::int as sample
      from public.products`;

    expect([...rows]).toEqual([
      { slug: "suplementos", position: 0, origin: "store" },
      { slug: "indumentaria", position: 1, origin: "store" },
      { slug: "accesorios", position: 2, origin: "store" },
    ]);
    expect(counts).toEqual({ products: 7, sample: 7 });
  });

  it("escribe las marcas de muestra una sola vez y las asigna", async () => {
    const rows = await sql`
      select nombre, origen from public.marcas order by nombre`;

    expect([...rows]).toEqual([
      { nombre: "Velquira", origen: "sample" },
      { nombre: "Zolvenda", origen: "sample" },
    ]);
    expect(await productBrands()).toEqual([
      ["proteina-en-polvo", "Velquira", "sample"],
      ["barra-de-cereal", "Velquira", "sample"],
      ["remera", "Zolvenda", "sample"],
      ["calza", "Zolvenda", "sample"],
      ["botella", null, null],
      ["banda-elastica", null, null],
      ["mochila", null, null],
    ]);
  });

  it("reconoce como ingresada a mano una marca sin productos", async () => {
    await addMarca("Test fixture store marca");

    expect(await handEnteredNames(sql)).toEqual(["Test fixture store marca"]);
  });

  it("escribe las subcategorías de muestra bajo su categoría y las asigna", async () => {
    expect(await subcategorias()).toEqual([
      ["indumentaria", "mujer", "Mujer", 0, "sample"],
      ["indumentaria", "hombre", "Hombre", 1, "sample"],
    ]);
    expect(await productSubcategories()).toContainEqual([
      "calza",
      "mujer",
      "sample",
    ]);
  });

  it.each([
    ["vacía", "indumentaria", "test-fixture-sub", "Test fixture sub", 7],
    // Igual a una categoría principal salvo por tener una categoría superior.
    ["que imita a una principal", "suplementos", "accesorios", "Accesorios", 2],
  ])(
    "reconoce como ingresada a mano una subcategoría %s",
    async (_case, padre, slug, name, position) => {
      try {
        await addSubcategory(padre, slug, name, position);

        expect(await handEnteredNames(sql)).toEqual([name]);
      } finally {
        await removeStoreSubcategories();
      }
    },
  );

  it("al vaciar, quita las subcategorías que no son del seed", async () => {
    await addSubcategory("accesorios", "test-fixture-demo", "Test fixture demo", 0, "demo");

    await replaceCatalog(sql, { ...sampleCatalog, products: [] });

    expect((await subcategorias()).map((row) => row[1])).toEqual([
      "mujer",
      "hombre",
    ]);
    await replaceCatalog(sql, sampleCatalog);
  });

  it("al vaciar, borra también los datos store y los demo del entorno de pruebas", async () => {
    await addCategory();
    await addMarca("Test fixture store marca");
    await addSubcategory("indumentaria", "test-fixture-sub", "Test fixture sub", 7);
    await addProduct("Test fixture store product");
    await useSubcategory("Test fixture store product", "indumentaria", "test-fixture-sub");
    await useMarca("Test fixture store product", "Test fixture store marca");
    await addProduct("Test fixture demo", "demo");
    await sql`
      update public.categories set name = 'Test fixture renamed'
      where slug = 'accesorios'`;

    await replaceCatalog(sql, sampleCatalog);

    expect(await handEnteredNames(sql)).toEqual([]);
    expect(await summary()).toEqual(SEEDED);
    const [demo] = await sql`
      select count(*)::int as total from public.products where origin = 'demo'`;
    expect(demo?.total).toBe(0);
  });

  // La marca se renombra, nunca se borra, y vuelve aunque la prueba falle.
  it("se niega en una base sin la marca y no cambia nada", async () => {
    await addProduct("Test fixture store product");
    const before = await everything();
    await sql`alter table entorno_pruebas.marca rename to marca_oculta`;
    try {
      await expect(replaceCatalog(sql, sampleCatalog)).rejects.toThrow(
        "no tiene la marca del entorno de pruebas",
      );
      await expect(setup()).rejects.toThrow(
        "no tiene la marca del entorno de pruebas",
      );
    } finally {
      await sql`alter table entorno_pruebas.marca_oculta rename to marca`;
    }

    expect(await everything()).toEqual(before);
  });

  // Nunca se usan los puertos de desarrollo: con el control roto, se escribiría.
  it("la preparación se niega ante otro destino y no cambia nada", async () => {
    const before = await everything();
    vi.stubEnv(
      "SUPABASE_DB_URL",
      "postgresql://postgres:postgres@127.0.0.1:1/postgres",
    );
    try {
      await expect(setup()).rejects.toThrow("debe apuntar al entorno de pruebas");
    } finally {
      vi.unstubAllEnvs();
    }

    expect(await everything()).toEqual(before);
  });

  it("no guarda un producto cuya subcategoría no existe", async () => {
    const before = await everything();
    const seed: CatalogSeed = {
      ...sampleCatalog,
      products: [
        { ...sampleCatalog.products[0]!, slugSubcategoria: "test-fixture-no" },
      ],
    };

    await expect(replaceCatalog(sql, seed)).rejects.toThrow("test-fixture-no");

    expect(await everything()).toEqual(before);
  });

  it("al vaciar, quita las marcas que no son del seed", async () => {
    await addMarca("Test fixture marca demo", "demo");

    await replaceCatalog(sql, { ...sampleCatalog, products: [] });

    expect([...(await sql`select * from public.marcas`)]).toEqual([]);
    await replaceCatalog(sql, sampleCatalog);
  });

  it("no reconoce datos a mano en la muestra y las categorías principales", async () => {
    expect(await handEnteredNames(sql)).toEqual([]);
  });

  it("nombra hasta cinco productos ingresados a mano", async () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      await addProduct(`Test fixture store ${n}`);
    }
    await addProduct("Test fixture demo", "demo");

    expect(await handEnteredNames(sql)).toEqual(
      [1, 2, 3, 4, 5].map((n) => `Test fixture store ${n}`),
    );
  });

  // Se revierte, así una categoría principal nunca queda renombrada.
  it("reconoce como ingresada a mano una categoría principal modificada", async () => {
    const rollback = new Error("reversión");

    await expect(
      sql.begin(async (tx) => {
        await tx`
          update public.categories set name = 'Test fixture renamed'
          where slug = 'accesorios'`;
        await expect(handEnteredNames(tx)).resolves.toEqual([
          "Test fixture renamed",
        ]);
        throw rollback;
      }),
    ).rejects.toBe(rollback);
  });

  it("no cambia nada cuando falla una escritura", async () => {
    const before = await everything();

    await expect(replaceCatalog(sql, brokenSeed)).rejects.toThrow(
      "variants_price_check",
    );

    expect(await everything()).toEqual(before);
  });
});

/** Las filas de la tienda, con las variantes de sus productos. */
async function storeRows() {
  return {
    categories: [
      ...(await sql`
        select * from public.categories where origin = 'store' order by id`),
    ],
    products: [
      ...(await sql`
        select * from public.products where origin = 'store' order by id`),
    ],
    variants: [
      ...(await sql`
        select v.* from public.variants v
        join public.products p on p.id = v.product_id
        where p.origin = 'store' order by v.id`),
    ],
  };
}

async function summary() {
  const [row] = await sql`
    select
      (select count(*)::int from public.products where origin = 'sample')
        as sample,
      (select array_agg(slug order by position, slug) from public.categories
        where name not like 'Test fixture%' and padre_id is null) as categories`;
  return row;
}

const SEEDED = {
  sample: 7,
  categories: ["suplementos", "indumentaria", "accesorios"],
};

describe("carga del catálogo ficticio", () => {
  beforeAll(() => replaceCatalog(sql, sampleCatalog));
  afterEach(async () => {
    await removeFixtures(sql);
    await replaceCatalog(sql, sampleCatalog);
  });

  it("reemplaza los datos de muestra y deja las filas store como estaban", async () => {
    await addCategory();
    await addProduct("Test fixture store product");
    await sql`
      update public.products set category_id =
        (select id from public.categories where slug = 'accesorios')
      where name = 'Test fixture store product'`;
    await sql`
      insert into public.categories (slug, name, origin)
      values ('test-fixture-leftover', 'Leftover of a test run', 'sample')`;
    await sql`update public.variants set price_centavos = 1
      where product_id in
        (select id from public.products where origin = 'sample')`;
    const before = await storeRows();

    await seedCatalog(sql, sampleCatalog);
    await seedCatalog(sql, sampleCatalog);

    expect(before.products).toHaveLength(1);
    expect(before.variants).toHaveLength(1);
    expect(await storeRows()).toEqual(before);
    expect(await summary()).toEqual(SEEDED);
    const [cheapest] = await sql`
      select min(price_centavos)::int as price from public.variants
      where product_id in
        (select id from public.products where origin = 'sample')`;
    expect(cheapest?.price).toBe(150000);
  });

  const stored = async (slug: string) => [
    ...(await sql`
      select * from public.categories where slug = ${slug} order by id`),
  ];

  it("no borra ni modifica una subcategoría store vacía", async () => {
    try {
      await addSubcategory("accesorios", "test-fixture-sub", "Test fixture sub", 7);
      const before = await stored("test-fixture-sub");

      await seedCatalog(sql, sampleCatalog);
      await seedCatalog(sql, sampleCatalog);

      expect(before).toHaveLength(1);
      expect(await stored("test-fixture-sub")).toEqual(before);
    } finally {
      await removeStoreSubcategories();
    }
  });

  it("reutiliza una subcategoría store por categoría y slug, sin modificarla", async () => {
    try {
      await sql`delete from public.products`;
      await sql`delete from public.categories where padre_id is not null`;
      await addSubcategory("indumentaria", "mujer", "Test fixture mujer", 9);
      // El mismo slug en otra categoría no sirve.
      await addSubcategory("accesorios", "mujer", "Test fixture otra", 8);
      const before = await stored("mujer");

      await seedCatalog(sql, sampleCatalog);
      await seedCatalog(sql, sampleCatalog);

      expect(before).toHaveLength(2);
      expect(await stored("mujer")).toEqual(before);
      expect(await productSubcategories()).toContainEqual([
        "calza",
        "mujer",
        "store",
      ]);
      expect((await subcategorias()).map((row) => row[2])).not.toContain("Mujer");
    } finally {
      await sql`delete from public.products`;
      await removeStoreSubcategories();
    }
  });

  it("conserva una subcategoría de muestra que usa un producto store", async () => {
    await addSubcategory("accesorios", "test-fixture-used", "Test fixture used", 0, "sample");
    await addSubcategory("accesorios", "test-fixture-spare", "Test fixture spare", 1, "sample");
    await addProduct("Test fixture store product");
    await useSubcategory("Test fixture store product", "accesorios", "test-fixture-used");
    const before = await stored("test-fixture-used");

    await seedCatalog(sql, sampleCatalog);

    expect(before).toHaveLength(1);
    expect(await stored("test-fixture-used")).toEqual(before);
    expect(await stored("test-fixture-spare")).toEqual([]);
  });

  // Una categoría que sobró de las pruebas no se borra si tiene subcategorías.
  it("conserva una categoría de muestra con una subcategoría store", async () => {
    try {
      await sql`
        insert into public.categories (slug, name, origin)
        values ('test-fixture-leftover', 'Leftover of a test run', 'sample')`;
      await addSubcategory("test-fixture-leftover", "test-fixture-sub", "Test fixture sub", 0);
      const before = await stored("test-fixture-sub");

      await seedCatalog(sql, sampleCatalog);

      expect(before).toHaveLength(1);
      expect(await stored("test-fixture-sub")).toEqual(before);
    } finally {
      await removeStoreSubcategories();
      await sql`delete from public.categories where slug = 'test-fixture-leftover'`;
    }
  });

  async function marcas() {
    return [...(await sql`select * from public.marcas order by nombre`)];
  }

  it("reutiliza una marca store sin distinguir mayúsculas y no la modifica", async () => {
    await sql`delete from public.products`;
    await sql`delete from public.marcas`;
    await addMarca("VELQUIRA");
    await addMarca("Test fixture store marca");
    const stored = async () =>
      (await marcas()).filter((row) => row.origen === "store");
    const before = await stored();

    try {
      await seedCatalog(sql, sampleCatalog);
      await seedCatalog(sql, sampleCatalog);

      expect(before).toHaveLength(2);
      expect(await stored()).toEqual(before);
      expect((await marcas()).map((row) => row.nombre)).not.toContain(
        "Velquira",
      );
      expect((await productBrands()).slice(0, 2)).toEqual([
        ["proteina-en-polvo", "VELQUIRA", "store"],
        ["barra-de-cereal", "VELQUIRA", "store"],
      ]);
    } finally {
      // removeFixtures no reconoce este nombre.
      await sql`delete from public.products where origin = 'sample'`;
      await sql`delete from public.marcas where nombre = 'VELQUIRA'`;
    }
  });

  it("conserva una marca de muestra que usa un producto store", async () => {
    await addProduct("Test fixture store product");
    await useMarca("Test fixture store product", "Zolvenda");
    await addMarca("Test fixture marca sobrante", "sample");
    const used = async () => [
      ...(await sql`
        select m.* from public.marcas m
        join public.products p on p.marca_id = m.id
        where p.origin = 'store'`),
    ];
    const before = await used();

    await seedCatalog(sql, sampleCatalog);

    expect(before).toHaveLength(1);
    expect(await used()).toEqual(before);
    expect((await marcas()).map((row) => row.nombre)).toEqual([
      "Velquira",
      "Zolvenda",
    ]);
  });

  it("restaura las categorías principales faltantes", async () => {
    await sql`delete from public.products`;
    await sql`delete from public.categories`;

    await seedCatalog(sql, sampleCatalog);

    expect(await summary()).toEqual(SEEDED);
  });

  it("deja como está una categoría principal modificada a mano", async () => {
    const rename = (name: string) => sql`
      update public.categories set name = ${name} where slug = 'accesorios'`;
    try {
      await rename("Test fixture renamed");
      const before = await storeRows();

      await seedCatalog(sql, sampleCatalog);

      expect(await storeRows()).toEqual(before);
    } finally {
      await rename("Accesorios");
    }
  });

  it("rechaza un slug que usa un producto store y no cambia nada", async () => {
    await sql`delete from public.products where slug = 'remera'`;
    await addProduct("Test fixture store product", "store", "remera");
    const before = await everything();

    await expect(seedCatalog(sql, sampleCatalog)).rejects.toThrow(
      /remera.*No se modificó nada/,
    );

    expect(await everything()).toEqual(before);
  });

  it("no cambia nada cuando falla una escritura", async () => {
    const before = await everything();

    await expect(seedCatalog(sql, brokenSeed)).rejects.toThrow(
      "variants_price_check",
    );

    expect(await everything()).toEqual(before);
  });
});

describe("el comando seed", () => {
  function seed(variables: Record<string, string> = {}) {
    return spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/catalog/cli.ts", "seed"],
      // Una variable ya definida prevalece sobre los archivos env.
      { env: { ...process.env, ...variables }, encoding: "utf8" },
    );
  }

  afterEach(async () => {
    await removeFixtures(sql);
    await replaceCatalog(sql, sampleCatalog);
  });

  it("restaura el catálogo ficticio y conserva las filas store", async () => {
    await addProduct("Test fixture store product");
    await sql`delete from public.products where origin = 'sample'`;
    const before = await storeRows();

    const result = seed();

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(await storeRows()).toEqual(before);
    expect(await summary()).toEqual(SEEDED);
  });

  // Los puertos cerrados representan un entorno detenido.
  it("falla con el mensaje cuando la base de datos no está en ejecución", () => {
    const result = seed({
      SUPABASE_URL: "http://127.0.0.1:1",
      SUPABASE_DB_URL: "postgresql://postgres:postgres@127.0.0.1:1/postgres",
    });

    expect(result.status).toBe(1);
    expect(result.stderr.trim()).toBe(UNREACHABLE_MESSAGE);
  });
});

describe("el aviso con orígenes mezclados", () => {
  const publico = createSupabaseCatalog(
    createSupabaseClient({
      url: env.supabaseUrl,
      publishableKey: env.publishableKey,
    }),
  );
  const cambiarOrigen = (slug: string, origin: string) =>
    sql`update public.products set origin = ${origin} where slug = ${slug}`;

  beforeAll(() => replaceCatalog(sql, sampleCatalog));

  it("con muestra y productos del dueño, avisa que hay muestra", async () => {
    await cambiarOrigen("remera", "store");

    expect(await publico.origenDelAviso()).toBe("sample");
  });

  it("con demo y muestra, avisa que hay demo", async () => {
    await cambiarOrigen("remera", "demo");

    expect(await publico.origenDelAviso()).toBe("demo");
  });
});
