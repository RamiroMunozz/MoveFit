import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { connect, removeFixtures } from "./support";

const sql = connect();

afterEach(() => removeFixtures(sql));
afterAll(() => sql.end());

/** The write must fail on exactly this constraint or index. */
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

// Arrays are written as literals, so a test can state any shape.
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

describe("status and origin", () => {
  it.each(["draft", "archived"])("accepts the status %s", async (status) => {
    await expect(insertProduct({ status })).resolves.toEqual(expect.any(String));
  });

  it("rejects an unknown status", async () => {
    await expectRejected(
      insertProduct({ status: "hidden" }),
      "products_status_check",
    );
  });

  it.each(["store", "sample", "demo"])("accepts the origin %s", async (origin) => {
    await expect(insertProduct({ origin })).resolves.toEqual(expect.any(String));
  });

  it("rejects an unknown product origin", async () => {
    await expectRejected(
      insertProduct({ origin: "panel" }),
      "products_origin_check",
    );
  });

  it("rejects an unknown category origin", async () => {
    await expectRejected(
      insertCategory(uniqueSlug(), "panel"),
      "categories_origin_check",
    );
  });

  it("treats a row added without an origin as entered by hand", async () => {
    const [row] = await sql`
      insert into public.products (name) values ('Test fixture product')
      returning origin`;

    expect(row.origin).toBe("store");
  });
});

describe("price and stock", () => {
  it.each(["0", "9007199254740991"])("accepts the price %s", async (price) => {
    const product = await insertProduct();
    const { id } = await insertVariant(product, { price });
    const [row] = await sql`
      select price_centavos from public.variants where id = ${id}`;

    expect(row.price_centavos).toBe(price);
  });

  it.each(["100.5", "-1", "9007199254740992", "NaN", "Infinity"])(
    "rejects the price %s",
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
  ])("accepts the stock %s and derives availability", async (stock, inStock) => {
    const product = await insertProduct();

    await expect(insertVariant(product, { stock })).resolves.toHaveProperty(
      "in_stock",
      inStock,
    );
  });

  it.each(["1.5", "-1", "1000001", "NaN"])(
    "rejects the stock %s",
    async (stock) => {
      const product = await insertProduct();

      await expectRejected(
        insertVariant(product, { stock }),
        "variants_stock_check",
      );
    },
  );
});

describe("option arrays", () => {
  const INVALID = ["{a,b,c}", "{NULL}", '{a,""}', "{{a},{b}}"];

  it.each(["{}", "{a}", "{a,b}"])("accepts %s", async (literal) => {
    const product = await insertProduct({ optionNames: literal });

    await expect(
      insertVariant(product, { optionValues: literal }),
    ).resolves.toHaveProperty("id");
  });

  it.each(INVALID)("rejects the option names %s", async (optionNames) => {
    await expectRejected(
      insertProduct({ optionNames }),
      "products_option_names_check",
    );
  });

  it.each(INVALID)("rejects the option values %s", async (optionValues) => {
    const product = await insertProduct();

    await expectRejected(
      insertVariant(product, { optionValues }),
      "variants_option_values_check",
    );
  });
});

describe("active combinations", () => {
  it.each(["{S,Negro}", "{}"])(
    "rejects a second active variant with %s",
    async (optionValues) => {
      const product = await insertProduct();
      await insertVariant(product, { optionValues });

      await expectRejected(
        insertVariant(product, { optionValues }),
        "variants_active_combination",
      );
    },
  );

  it("lets inactive variants repeat a combination", async () => {
    const product = await insertProduct();
    await insertVariant(product, { optionValues: "{S}" });

    await expect(
      insertVariant(product, { optionValues: "{S}", isActive: false }),
    ).resolves.toHaveProperty("id");
  });
});

describe("slugs and categories", () => {
  const BAD_SLUGS = ["", "Remera", "a b", "a_b", "-a", "a-", "a--b"];

  it.each(BAD_SLUGS)("rejects the product slug %j", async (slug) => {
    await expectRejected(insertProduct({ slug }), "products_slug_format");
  });

  it.each(BAD_SLUGS)("rejects the category slug %j", async (slug) => {
    await expectRejected(insertCategory(slug), "categories_slug_format");
  });

  it("rejects a repeated product slug", async () => {
    const slug = uniqueSlug();
    await insertProduct({ slug });

    await expectRejected(insertProduct({ slug }), "products_slug_key");
  });

  it("rejects a repeated category slug", async () => {
    const slug = uniqueSlug();
    await insertCategory(slug);

    await expectRejected(insertCategory(slug), "categories_slug_key");
  });

  it("lets several drafts have no slug", async () => {
    await insertProduct();

    await expect(insertProduct()).resolves.toEqual(expect.any(String));
  });

  it("rejects a category that does not exist", async () => {
    await expectRejected(
      insertProduct({ categoryId: randomUUID() }),
      "products_category",
    );
  });
});

describe("identifiers and order", () => {
  // Guard: nothing rewrites an id.
  it("keeps the variant id when it is deactivated and activated again", async () => {
    const product = await insertProduct();
    const { id } = await insertVariant(product);

    await sql`update public.variants set is_active = false where id = ${id}`;
    await sql`update public.variants set is_active = true where id = ${id}`;

    const rows = await sql`
      select id, is_active from public.variants where product_id = ${product}`;
    expect(rows).toEqual([{ id, is_active: true }]);
  });

  // Guard: the position column is what reads order by.
  it("orders by the stored position, not by name or insertion", async () => {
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

describe("drafts and publication", () => {
  async function publishedValues(optionNames = "{}"): Promise<ProductValues> {
    return {
      slug: uniqueSlug(),
      description: "A fictional product.",
      categoryId: await insertCategory(),
      status: "published",
      optionNames,
    };
  }

  it("accepts a draft with only a name", async () => {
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

  // Stored, and hidden by the access rules.
  it("accepts a complete published product with no variants", async () => {
    await expect(insertProduct(await publishedValues())).resolves.toEqual(
      expect.any(String),
    );
  });

  it.each([
    ["a slug", { slug: null }],
    ["a category", { categoryId: null }],
    ["a description", { description: "" }],
    ["a description that is not blank", { description: " \n\t " }],
  ])("rejects a published product without %s", async (_, missing) => {
    const values = { ...(await publishedValues()), ...missing };

    await expectRejected(insertProduct(values), "products_published_complete");
  });

  it.each(["{}", "{S,Negro}"])(
    "rejects an active variant with %s on a one-option published product",
    async (optionValues) => {
      const product = await insertProduct(await publishedValues("{Talle}"));

      await expectRejected(
        insertVariant(product, { optionValues }),
        "variants_match_options",
      );
    },
  );

  it("checks the option values at commit, not at each statement", async () => {
    const product = await insertProduct(await publishedValues("{Talle}"));
    await insertVariant(product, { optionValues: "{S}" });

    // Adding an option and its values must be possible in one transaction.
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

  it("rejects changing the options of a published product alone", async () => {
    const product = await insertProduct(await publishedValues("{Talle}"));
    await insertVariant(product, { optionValues: "{S}" });

    await expectRejected(
      sql`update public.products set option_names = '{}' where id = ${product}`,
      "variants_match_options",
    );
  });

  it("rejects publishing a draft whose variants do not match", async () => {
    const values = await publishedValues("{Talle}");
    const product = await insertProduct({ ...values, status: "draft" });
    await insertVariant(product);

    await expectRejected(
      sql`update public.products set status = 'published' where id = ${product}`,
      "variants_match_options",
    );
  });

  it("accepts an inactive variant with the old shape", async () => {
    const product = await insertProduct(await publishedValues("{Talle}"));

    await expect(
      insertVariant(product, { isActive: false }),
    ).resolves.toHaveProperty("id");
  });

  it("rejects activating a variant with the old shape", async () => {
    const product = await insertProduct(await publishedValues("{Talle}"));
    const { id } = await insertVariant(product, { isActive: false });

    await expectRejected(
      sql`update public.variants set is_active = true where id = ${id}`,
      "variants_match_options",
    );
  });
});

describe("top categories", () => {
  // The position of a sample category is its place in the list.
  it("come with the migration and agree with the sample catalog", async () => {
    const rows = await sql`
      select slug, name, position, origin from public.categories
      where name not like 'Test fixture%'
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

// Structural guard: a later migration that forgets a revoke or a policy fails
// here.
describe("privileges", () => {
  // Everything anon can do in the public schema, column by column.
  const ANON = [
    ...["id", "name", "position", "slug"].map((c) => `SELECT categories.${c}`),
    ...[
      "category_id",
      "description",
      "id",
      "name",
      "option_names",
      "origin",
      "position",
      "slug",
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

  // Effective privileges, including those inherited through PUBLIC.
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
      -- Privileges that exist only for a whole table.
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

  it("has row-level security on every table in public", async () => {
    const rows = await sql`
      select c.relname, c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
      order by c.relname`;

    expect(rows.map((row) => row.relname)).toEqual(
      expect.arrayContaining(["categories", "products", "variants"]),
    );
    expect(rows.filter((row) => !row.relrowsecurity)).toEqual([]);
  });

  it("grants anon exactly the public columns", async () => {
    expect(await privileges("anon")).toEqual(ANON);
  });

  it.each(["authenticated", "service_role"])(
    "grants %s nothing",
    async (role) => {
      expect(await privileges(role)).toEqual([]);
    },
  );

  it("exposes no function of the public schema to anon", async () => {
    const rows = await sql`
      select p.proname from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')`;

    expect([...rows]).toEqual([]);
  });

  it("lets anon run only the visibility helper in the private schema", async () => {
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
