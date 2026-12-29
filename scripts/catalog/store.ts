// The only writer of the local catalog. Every change is one transaction over a
// direct connection.

import postgres from "postgres";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogSeed, ProductRecord } from "@/domain/catalog/record";

export type Sql = postgres.Sql;
type Queryable = postgres.Sql | postgres.TransactionSql;

/** Every database has these; their place in the list is their position. */
const TOP_CATEGORIES = sampleCatalog.categories.map((category, position) => ({
  ...category,
  position,
}));

export function connect(databaseUrl: string): Sql {
  return postgres(databaseUrl, { max: 1, onnotice: () => {} });
}

/**
 * Throws when the catalog holds data that a test run must not clear. Top
 * categories are ignored unless one was changed by hand.
 */
export async function assertOnlyDisposableData(sql: Queryable): Promise<void> {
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
  const names = [...products, ...changed].map((row) => row.name).slice(0, 5);
  if (names.length > 0) {
    throw new Error(
      `Data entered by hand was found: ${names.join(", ")}. ` +
        "Keep it and do not run the tests on this database.",
    );
  }

  const [demo] = await sql`
    select 1 from public.products where origin = 'demo' limit 1`;
  if (demo) {
    throw new Error(
      "Demo products were found. Run npm run demo:remove, then the tests, " +
        "then npm run demo:load.",
    );
  }
}

/** Adds the seed. A category that is already stored is left as it is. */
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
  const [row] = await sql`
    insert into public.products
      (slug, name, description, category_id, status, option_names, position,
       origin)
    values (
      ${product.slug}, ${product.name}, ${product.description},
      (select id from public.categories where slug = ${product.categorySlug}),
      ${product.status}, ${[...product.optionNames]}, ${position}, ${origin})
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
 * Leaves the database holding the seed and nothing else, for test runs. It
 * refuses, in the same transaction, before clearing data that is not disposable.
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
    await insertSeed(tx, seed);
  });
}

/**
 * Replaces the sample data with the seed and adds missing categories. Rows that
 * are not sample data are never deleted or changed.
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
        "The sample catalog needs slugs that other products use: " +
          `${taken.map((row) => row.slug).join(", ")}. Nothing was changed.`,
      );
    }
    await tx`delete from public.products where origin = 'sample'`;
    // Left behind by an interrupted test run.
    await tx`
      delete from public.categories c
      where c.origin = 'sample' and c.slug <> all(${kept})
        and not exists
          (select 1 from public.products p where p.category_id = c.id)`;
    await insertSeed(tx, seed);
  });
}
