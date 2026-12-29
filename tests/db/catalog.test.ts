import { spawnSync } from "node:child_process";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createSupabaseCatalog } from "@/adapters/supabase/catalog";
import { createSupabaseClient } from "@/adapters/supabase/client";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogSeed } from "@/domain/catalog/record";
import {
  assertOnlyDisposableData,
  replaceCatalog,
  seedCatalog,
} from "../../scripts/catalog/store";
import { UNREACHABLE_MESSAGE } from "../../scripts/catalog/env";
import { describeCatalogRepository } from "../contract/catalog-repository.contract";
import setup from "./global-setup";
import { connect, env, removeFixtures } from "./support";

// The rows of origin "store" made here have names that start with "Test
// fixture", so removeFixtures takes them away even after a failed test.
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

/** Every stored row, to prove that nothing was deleted or changed. */
async function everything() {
  return {
    categories: [...(await sql`select * from public.categories order by id`)],
    products: [...(await sql`select * from public.products order by id`)],
    variants: [...(await sql`select * from public.variants order by id`)],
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

function addCategory() {
  return sql`
    insert into public.categories (slug, name, position)
    values ('test-fixture-hand-added', 'Test fixture category', 9)`;
}

async function refusal(): Promise<string> {
  try {
    await assertOnlyDisposableData(sql);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("Expected the guard to refuse.");
}

/** The sample catalog with one more product, which the database rejects. */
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

describe("the catalog writer", () => {
  beforeAll(() => replaceCatalog(sql, sampleCatalog));
  afterEach(() => removeFixtures(sql));

  it("writes the sample catalog, with top categories as store rows", async () => {
    const rows = await sql`
      select slug, position, origin from public.categories order by position`;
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

  it("lets a test run go on over sample data and top categories", async () => {
    await expect(assertOnlyDisposableData(sql)).resolves.toBeUndefined();
  });

  it("stops on hand-entered products, names five and changes nothing", async () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      await addProduct(`Test fixture store ${n}`);
    }
    await addProduct("Test fixture demo", "demo");
    const before = await everything();

    const message = await refusal();

    expect(message).toContain("entered by hand");
    expect(message).toContain("Test fixture store 5.");
    expect(message).not.toContain("Test fixture store 6");
    expect(message).not.toMatch(/reset|demo:/);
    await expect(replaceCatalog(sql, sampleCatalog)).rejects.toThrow(message);
    await expect(setup()).rejects.toThrow(message);
    expect(await everything()).toEqual(before);
  });

  it("stops on a category added by hand and changes nothing", async () => {
    await addCategory();
    const before = await everything();

    await expect(replaceCatalog(sql, sampleCatalog)).rejects.toThrow(
      "Test fixture category",
    );
    expect(await everything()).toEqual(before);
  });

  // Rolled back, so a top category is never left renamed.
  it("stops on a top category changed by hand", async () => {
    const rollback = new Error("rollback");

    await expect(
      sql.begin(async (tx) => {
        await tx`
          update public.categories set name = 'Test fixture renamed'
          where slug = 'accesorios'`;
        await expect(assertOnlyDisposableData(tx)).rejects.toThrow(
          "Test fixture renamed",
        );
        throw rollback;
      }),
    ).rejects.toBe(rollback);
  });

  it("stops on demo data, says what to run and changes nothing", async () => {
    await addProduct("Test fixture demo", "demo");
    const before = await everything();

    const message = await refusal();

    expect(message).toMatch(/demo:remove.*tests.*demo:load/);
    await expect(replaceCatalog(sql, sampleCatalog)).rejects.toThrow(message);
    expect(await everything()).toEqual(before);
  });

  it("changes nothing when a write fails", async () => {
    const before = await everything();

    await expect(replaceCatalog(sql, brokenSeed)).rejects.toThrow(
      "variants_price_check",
    );

    expect(await everything()).toEqual(before);
  });
});

/** The rows that belong to the store, with the variants of its products. */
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
        where name not like 'Test fixture%') as categories`;
  return row;
}

const SEEDED = {
  sample: 7,
  categories: ["suplementos", "indumentaria", "accesorios"],
};

describe("seeding the fictional catalog", () => {
  beforeAll(() => replaceCatalog(sql, sampleCatalog));
  afterEach(async () => {
    await removeFixtures(sql);
    await replaceCatalog(sql, sampleCatalog);
  });

  it("replaces sample data and leaves store rows as they were", async () => {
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

  it("restores missing top categories", async () => {
    await sql`delete from public.products`;
    await sql`delete from public.categories`;

    await seedCatalog(sql, sampleCatalog);

    expect(await summary()).toEqual(SEEDED);
  });

  it("leaves a top category changed by hand as it is", async () => {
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

  it("refuses a slug that a store product uses and changes nothing", async () => {
    await sql`delete from public.products where slug = 'remera'`;
    await addProduct("Test fixture store product", "store", "remera");
    const before = await everything();

    await expect(seedCatalog(sql, sampleCatalog)).rejects.toThrow(
      /remera.*Nothing was changed/,
    );

    expect(await everything()).toEqual(before);
  });

  it("changes nothing when a write fails", async () => {
    const before = await everything();

    await expect(seedCatalog(sql, brokenSeed)).rejects.toThrow(
      "variants_price_check",
    );

    expect(await everything()).toEqual(before);
  });
});

describe("the seed command", () => {
  function seed(variables: Record<string, string> = {}) {
    return spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/catalog/cli.ts", "seed"],
      // A variable that is already set wins over the env files.
      { env: { ...process.env, ...variables }, encoding: "utf8" },
    );
  }

  afterEach(async () => {
    await removeFixtures(sql);
    await replaceCatalog(sql, sampleCatalog);
  });

  it("restores the fictional catalog and keeps store rows", async () => {
    await addProduct("Test fixture store product");
    await sql`delete from public.products where origin = 'sample'`;
    const before = await storeRows();

    const result = seed();

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(await storeRows()).toEqual(before);
    expect(await summary()).toEqual(SEEDED);
  });

  // Closed ports stand for a stopped stack.
  it("fails with the message when the database is not running", () => {
    const result = seed({
      SUPABASE_URL: "http://127.0.0.1:1",
      SUPABASE_DB_URL: "postgresql://postgres:postgres@127.0.0.1:1/postgres",
    });

    expect(result.status).toBe(1);
    expect(result.stderr.trim()).toBe(UNREACHABLE_MESSAGE);
  });
});
