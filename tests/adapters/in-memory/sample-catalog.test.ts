import { beforeAll, describe, expect, it } from "vitest";
import { createInMemoryCatalog } from "@/adapters/in-memory/catalog";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { Product } from "@/domain/catalog/product";

const catalog = createInMemoryCatalog(sampleCatalog);
let products: readonly Product[];

beforeAll(async () => {
  products = await catalog.listProducts();
});

const prices = (product: Product) =>
  new Set(product.variants.map((variant) => variant.price));

describe("sample catalog", () => {
  it("has exactly the three categories", async () => {
    expect(await catalog.listCategories()).toEqual([
      { slug: "suplementos", name: "Suplementos" },
      { slug: "indumentaria", name: "Indumentaria" },
      { slug: "accesorios", name: "Accesorios" },
    ]);
  });

  it.each(["suplementos", "indumentaria", "accesorios"])(
    "has a published product in %s",
    async (categorySlug) => {
      const inCategory = await catalog.listProducts({ categorySlug });

      expect(inCategory.length).toBeGreaterThan(0);
    },
  );

  it.each<[string, (product: Product) => boolean]>([
    ["two options", (p) => p.optionNames.length === 2],
    ["no options", (p) => p.optionNames.length === 0],
    ["variants that differ in price", (p) => prices(p).size > 1],
    [
      "no available variant",
      (p) => p.variants.every((v) => v.availability === "out-of-stock"),
    ],
    [
      "a missing option combination",
      (p) => {
        if (p.optionNames.length !== 2) return false;
        const first = new Set(p.variants.map((v) => v.optionValues[0]));
        const second = new Set(p.variants.map((v) => v.optionValues[1]));
        return p.variants.length < first.size * second.size;
      },
    ],
  ])("has a product with %s", (_case, matches) => {
    expect(products.filter(matches)).not.toEqual([]);
  });

  it("has a published product whose cheapest variant is inactive", () => {
    const matches = sampleCatalog.products.filter((product) => {
      const cheapest = Math.min(
        ...product.variants.map((v) => v.priceCentavos),
      );
      return (
        product.status === "published" &&
        product.variants.some((v) => v.isActive) &&
        product.variants
          .filter((v) => v.priceCentavos === cheapest)
          .every((v) => !v.isActive)
      );
    });

    expect(matches).not.toEqual([]);
  });

  it("has a draft product that is hidden", async () => {
    const draft = sampleCatalog.products.find((p) => p.status === "draft");

    expect(draft).toBeDefined();
    expect(await catalog.getProductBySlug(draft!.slug)).toBeNull();
  });

  it("has a distinctive stock quantity to look for in responses", () => {
    const stocks = sampleCatalog.products.flatMap((p) =>
      p.variants.map((v) => v.stock),
    );

    expect(stocks.filter((stock) => stock === 48271)).toHaveLength(1);
  });

  // The database stores variant ids as uuid.
  it("is sample data with a distinct UUID for every variant", () => {
    const ids = sampleCatalog.products.flatMap((p) =>
      p.variants.map((v) => v.id),
    );

    expect(sampleCatalog.origin).toBe("sample");
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });

  it("says in every description that the product is a sample", () => {
    expect(sampleCatalog.products).toHaveLength(7);
    for (const product of sampleCatalog.products) {
      expect(product.description).toContain("de muestra");
    }
  });
});
