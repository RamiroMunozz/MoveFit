import { describe, expect, it, vi } from "vitest";
import { createSupabaseCatalog } from "@/adapters/supabase/catalog";
import { createSupabaseClient } from "@/adapters/supabase/client";

// The API is faked at the network, so the real client parses the answers.
function catalogAnswering(
  body: unknown,
  { status = 200, onInvalidProduct = vi.fn() } = {},
) {
  const client = createSupabaseClient(
    { url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_x" },
    async () => Response.json(body, { status }),
  );
  return createSupabaseCatalog(client, { onInvalidProduct });
}

function row(slug: string, price = 250000) {
  return {
    slug,
    name: `Product ${slug}`,
    description: "A fictional product.",
    option_names: ["Size"],
    category: { slug: "shoes", name: "Shoes" },
    variants: [
      { id: `${slug}-s`, option_values: ["S"], price_centavos: price, in_stock: true },
      { id: `${slug}-m`, option_values: ["M"], price_centavos: 100, in_stock: false },
    ],
  };
}

describe("row mapping", () => {
  it("builds a product, with availability from in_stock", async () => {
    const found = await catalogAnswering([row("tee")]).getProductBySlug("tee");

    expect(found).toEqual({
      slug: "tee",
      name: "Product tee",
      description: "A fictional product.",
      category: { slug: "shoes", name: "Shoes" },
      optionNames: ["Size"],
      variants: [
        { id: "tee-s", optionValues: ["S"], price: 250000, availability: "available" },
        { id: "tee-m", optionValues: ["M"], price: 100, availability: "out-of-stock" },
      ],
    });
  });

  it.each([
    ["listCategories", (c: ReturnType<typeof catalogAnswering>) => c.listCategories()],
    ["listProducts", (c: ReturnType<typeof catalogAnswering>) => c.listProducts()],
    ["getProductBySlug", (c: ReturnType<typeof catalogAnswering>) => c.getProductBySlug("tee")],
  ])("rejects when the API answers %s with an error", async (_, read) => {
    const catalog = catalogAnswering(
      { code: "42501", message: "permission denied" },
      { status: 401 },
    );

    await expect(read(catalog)).rejects.toThrow("permission denied");
  });
});

describe("a malformed row", () => {
  // A fractional price cannot be stored, but the adapter does not rely on that.
  const rows = [row("good"), row("bad", 100.5)];

  it("is left out of the list and reported", async () => {
    const onInvalidProduct = vi.fn();
    const catalog = catalogAnswering(rows, { onInvalidProduct });

    const products = await catalog.listProducts();

    expect(products.map((p) => p.slug)).toEqual(["good"]);
    expect(onInvalidProduct.mock.calls).toEqual([
      ["bad", expect.any(RangeError)],
    ]);
  });

  it("fails its own page instead of being unknown", async () => {
    const catalog = catalogAnswering([row("bad", 100.5)]);

    await expect(catalog.getProductBySlug("bad")).rejects.toThrow(RangeError);
  });

  it("is reported to the console by default", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const client = createSupabaseClient(
      { url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_x" },
      async () => Response.json(rows),
    );

    await createSupabaseCatalog(client).listProducts();

    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('"bad"'),
      expect.any(RangeError),
    );
    log.mockRestore();
  });
});
