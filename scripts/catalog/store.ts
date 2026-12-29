// El único que escribe en el catálogo local. Cada cambio es una transacción
// sobre una conexión directa.

import postgres from "postgres";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogSeed, ProductRecord } from "@/domain/catalog/record";

export type Sql = postgres.Sql;
export type Queryable = postgres.Sql | postgres.TransactionSql;

/** Toda base de datos las tiene; su lugar en la lista es su posición. */
const TOP_CATEGORIES = sampleCatalog.categories.map((category, position) => ({
  ...category,
  position,
}));

export function connect(databaseUrl: string): Sql {
  return postgres(databaseUrl, { max: 1, onnotice: () => {} });
}

/**
 * Hasta cinco nombres de datos ingresados a mano. Las categorías principales se
 * ignoran salvo que se hayan modificado a mano. Una marca cuenta aunque ningún
 * producto la use.
 */
export async function handEnteredNames(sql: Queryable): Promise<string[]> {
  const products = await sql`
    select name from public.products where origin = 'store'
    order by name limit 5`;
  const categories = await sql`
    select slug, name, position from public.categories where origin = 'store'
    order by name`;
  const changed = categories.filter(
    (row) =>
      !TOP_CATEGORIES.some(
        (top) =>
          top.slug === row.slug &&
          top.name === row.name &&
          top.position === row.position,
      ),
  );
  return [...products, ...changed, ...(await marcasIngresadasAMano(sql))]
    .map((row) => row.name as string)
    .slice(0, 5);
}

// El reinicio también lee bases anteriores a la migración de marcas.
async function marcasIngresadasAMano(sql: Queryable) {
  const [marcas] = await sql`
    select to_regclass('public.marcas') is null as missing`;
  if (marcas?.missing) return [];
  return sql`
    select nombre as name from public.marcas where origen = 'store'
    order by nombre limit 5`;
}

/** Lanza un error si el catálogo tiene datos que las pruebas no deben borrar. */
export async function assertOnlyDisposableData(sql: Queryable): Promise<void> {
  const names = await handEnteredNames(sql);
  if (names.length > 0) {
    throw new Error(
      `Se encontraron datos ingresados a mano: ${names.join(", ")}. ` +
        "Consérvelos y no ejecute las pruebas en esta base de datos.",
    );
  }

  const [demo] = await sql`
    select 1 from public.products where origin = 'demo' limit 1`;
  if (demo) {
    throw new Error(
      "Se encontraron productos demo. Ejecute npm run demo:remove, luego las " +
        "pruebas y después npm run demo:load.",
    );
  }
}

/** Agrega el seed. Una categoría ya guardada se deja como está. */
async function insertSeed(
  sql: postgres.TransactionSql,
  seed: CatalogSeed,
): Promise<void> {
  for (const [position, { slug, name }] of seed.categories.entries()) {
    const isTop = TOP_CATEGORIES.some((top) => top.slug === slug);
    await sql`
      insert into public.categories (slug, name, position, origin)
      values (${slug}, ${name}, ${position}, ${isTop ? "store" : seed.origin})
      on conflict (slug) do nothing`;
  }
  for (const [position, product] of seed.products.entries()) {
    await insertProduct(sql, product, position, seed.origin);
  }
}

async function insertProduct(
  sql: postgres.TransactionSql,
  product: ProductRecord,
  position: number,
  origin: CatalogSeed["origin"],
): Promise<void> {
  const marcaId = await buscarOAgregarMarca(sql, product.marca, origin);
  const [row] = await sql`
    insert into public.products
      (slug, name, description, category_id, marca_id, status, option_names,
       position, origin)
    values (
      ${product.slug}, ${product.name}, ${product.description},
      (select id from public.categories where slug = ${product.categorySlug}),
      ${marcaId}, ${product.status}, ${[...product.optionNames]}, ${position}, ${origin})
    returning id`;
  for (const [variantPosition, variant] of product.variants.entries()) {
    await sql`
      insert into public.variants
        (id, product_id, option_values, price_centavos, stock, is_active,
         position)
      values (
        ${variant.id}, ${row!.id}, ${[...variant.optionValues]},
        ${String(variant.priceCentavos)}::numeric, ${variant.stock},
        ${variant.isActive}, ${variantPosition})`;
  }
}

/**
 * Reutiliza la marca guardada con el mismo nombre, sin distinguir mayúsculas y
 * sin modificarla.
 */
async function buscarOAgregarMarca(
  sql: postgres.TransactionSql,
  nombre: string | null,
  origen: CatalogSeed["origin"],
): Promise<string | null> {
  if (nombre === null) return null;
  await sql`
    insert into public.marcas (nombre, origen) values (${nombre}, ${origen})
    on conflict (lower(nombre)) do nothing`;
  const [row] = await sql`
    select id from public.marcas where lower(nombre) = lower(${nombre})`;
  return row!.id as string;
}

/**
 * Deja en la base de datos solo el seed, para las pruebas. Se niega, en la misma
 * transacción, antes de borrar datos que no sean descartables.
 */
export async function replaceCatalog(
  sql: Sql,
  seed: CatalogSeed,
): Promise<void> {
  const kept = seed.categories.map((category) => category.slug);
  await sql.begin(async (tx) => {
    await assertOnlyDisposableData(tx);
    await tx`delete from public.products where origin <> 'store'`;
    await tx`delete from public.categories where slug <> all(${kept})`;
    await tx`delete from public.marcas where origen <> 'store'`;
    await insertSeed(tx, seed);
  });
}

/**
 * Reemplaza los datos de muestra por el seed y agrega las categorías y marcas
 * faltantes.
 * Las filas que no son de muestra nunca se borran ni se modifican.
 */
export async function seedCatalog(sql: Sql, seed: CatalogSeed): Promise<void> {
  const slugs = seed.products.map((product) => product.slug);
  const kept = seed.categories.map((category) => category.slug);
  await sql.begin(async (tx) => {
    const taken = await tx`
      select slug from public.products
      where origin <> 'sample' and slug = any(${slugs})
      order by slug`;
    if (taken.length > 0) {
      throw new Error(
        "El catálogo de muestra necesita slugs que usan otros productos: " +
          `${taken.map((row) => row.slug).join(", ")}. No se modificó nada.`,
      );
    }
    await tx`delete from public.products where origin = 'sample'`;
    // Restos de una ejecución de pruebas interrumpida.
    await tx`
      delete from public.categories c
      where c.origin = 'sample' and c.slug <> all(${kept})
        and not exists
          (select 1 from public.products p where p.category_id = c.id)`;
    // Una marca de muestra que otro producto usa se conserva.
    await tx`
      delete from public.marcas m
      where m.origen = 'sample'
        and not exists
          (select 1 from public.products p where p.marca_id = m.id)`;
    await insertSeed(tx, seed);
  });
}
