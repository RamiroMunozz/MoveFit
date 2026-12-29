import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect, env, removeFixtures } from "./support";

// Everything here goes through the API with the publishable key, as an attacker
// would. The direct connection only prepares data and proves it exists, so an
// empty answer means "denied" and not "missing".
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

describe("published data", () => {
  it("lets a visitor read categories", async () => {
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

  it("lets a visitor read a published product", async () => {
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

  it("lets a visitor read active variants, with availability", async () => {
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
        // A JSON number, exact up to the largest price the table accepts.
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

describe("hidden data", () => {
  it.each(["draft", "archived", "allInactive"] as const)(
    "hides the %s product and its variants",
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

  it("hides an inactive variant of a published product", async () => {
    expect(await stored("variants", ids.variant.inactive)).toHaveLength(1);

    const answer = await visitor
      .from("variants")
      .select("id")
      .eq("id", ids.variant.inactive);

    expect(answer).toMatchObject({ error: null, data: [] });
  });

  it("returns only the visible fixture product without a filter", async () => {
    const { data } = await visitor.from("products").select("id, slug");

    expect(
      data?.filter(({ slug }) => slug?.startsWith("test-fixture-")),
    ).toEqual([{ id: ids.published, slug: "test-fixture-published" }]);
  });

  it.each([
    ["products", "status"],
    ["variants", "is_active"],
    ["categories", "origin"],
  ])("denies reading %s.%s", async (table, column) => {
    const { data, error } = await visitor.from(table).select(column);

    expect(data).toBeNull();
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe("exact stock", () => {
  const attempts = {
    select: () => visitor.from("variants").select("stock"),
    filter: () => visitor.from("variants").select("id").eq("stock", STOCK),
    "range filter": () =>
      visitor.from("variants").select("id").gt("stock", STOCK - 1),
    sort: () => visitor.from("variants").select("id").order("stock"),
    "select every column": () => visitor.from("variants").select("*"),
    "select through the product": () =>
      visitor.from("products").select("id, variants(stock)"),
  };

  it.each(Object.entries(attempts))("cannot be read by %s", async (_, attempt) => {
    const { data, error } = await attempt();

    expect(data).toBeNull();
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it.each(["categories", "products"])(
    "cannot read %s with every column",
    async (table) => {
      const { data, error } = await visitor.from(table).select("*");

      expect(data).toBeNull();
      expect(error?.code).toBe(PERMISSION_DENIED);
    },
  );

  it("reports a variant as not available when its stock reaches zero", async () => {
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

describe("the visibility helper", () => {
  // Guard: the private schema is not exposed by the API.
  it.each([
    ["public", "PGRST202"],
    ["private", "PGRST106"],
  ])("cannot be called through the %s schema", async (schema, code) => {
    const { data, error } = await visitor
      .schema(schema)
      .rpc("is_visible", { target: ids.published });

    expect(data).toBeNull();
    expect(error?.code).toBe(code);
  });
});

describe("writes", () => {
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

  it.each(TABLES)("cannot insert into %s", async (table) => {
    const before = await count(table);

    const { error } = await visitor.from(table).insert(rows[table].insert());

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await count(table)).toBe(before);
  });

  it.each(TABLES)("cannot update %s", async (table) => {
    const before = await stored(table, rows[table].id());

    const { error } = await visitor
      .from(table)
      .update({ position: 7 })
      .eq("id", rows[table].id());

    expect(before).toHaveLength(1);
    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await stored(table, rows[table].id())).toEqual(before);
  });

  // Children first, so that a delete that wrongly succeeds cannot cascade into
  // the next case.
  it.each([...TABLES].reverse())("cannot delete from %s", async (table) => {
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
