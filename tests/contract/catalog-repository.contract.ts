import { beforeAll, describe, expect, it } from "vitest";
import type {
  CatalogSeed,
  ProductRecord,
  VariantRecord,
} from "@/domain/catalog/record";
import type { CatalogRepository } from "@/domain/catalog/repository";

/** A published product with one active variant and no options. */
function record(
  slug: string,
  categorySlug: string,
  variantId: string,
): ProductRecord {
  return {
    slug,
    name: `Product ${slug}`,
    description: `Description of ${slug}.`,
    categorySlug,
    status: "published",
    optionNames: [],
    variants: [
      {
        id: variantId,
        optionValues: [],
        priceCentavos: 100000,
        stock: 5,
        isActive: true,
      },
    ],
  };
}

const variant = (
  suffix: number,
  change: Partial<VariantRecord> = {},
): VariantRecord => ({
  id: `00000000-0000-4000-8000-${String(suffix).padStart(12, "0")}`,
  optionValues: [],
  priceCentavos: 100000,
  stock: 5,
  isActive: true,
  ...change,
});

// Display order on purpose differs from alphabetical order.
const seed: CatalogSeed = {
  origin: "sample",
  categories: [
    { slug: "shoes", name: "Shoes" },
    { slug: "bags", name: "Bags" },
    { slug: "empty", name: "Empty" },
  ],
  products: [
    record("trail", "shoes", "00000000-0000-4000-8000-000000000001"),
    record("duffel", "bags", "00000000-0000-4000-8000-000000000002"),
    {
      ...record("draft", "shoes", "00000000-0000-4000-8000-000000000004"),
      status: "draft",
    },
    record("court", "shoes", "00000000-0000-4000-8000-000000000003"),
    {
      ...record("archived", "bags", "00000000-0000-4000-8000-000000000005"),
      status: "archived",
    },
    {
      ...record("withdrawn", "bags", "00000000-0000-4000-8000-000000000006"),
      optionNames: ["Size"],
      variants: [
        variant(6, { optionValues: ["S"], isActive: false }),
        variant(7, { optionValues: ["M"], isActive: false }),
      ],
    },
    {
      ...record("tote", "bags", "00000000-0000-4000-8000-000000000008"),
      optionNames: ["Size"],
      variants: [
        variant(8, {
          optionValues: ["S"],
          priceCentavos: 1000,
          isActive: false,
        }),
        variant(9, { optionValues: ["M"] }),
      ],
    },
    {
      ...record("tee", "shoes", "00000000-0000-4000-8000-000000000010"),
      optionNames: ["Size", "Color"],
      variants: [
        variant(12, {
          optionValues: ["M", "Red"],
          priceCentavos: 250000,
          stock: 0,
        }),
        variant(10, { optionValues: ["S", "Red"], stock: 48271 }),
        variant(11, { optionValues: ["S", "Blue"], stock: 0 }),
      ],
    },
  ],
};

/** The behavior every catalog data source must have. Tests are read-only. */
export function describeCatalogRepository(
  name: string,
  create: (seed: CatalogSeed) => Promise<CatalogRepository>,
): void {
  describe(`${name} catalog repository`, () => {
    let catalog: CatalogRepository;

    beforeAll(async () => {
      catalog = await create(seed);
    });

    async function slugs(categorySlug?: string) {
      const products = await catalog.listProducts({ categorySlug });
      return products.map((product) => product.slug);
    }

    it("lists categories in display order", async () => {
      expect(await catalog.listCategories()).toEqual(seed.categories);
    });

    it("lists products in display order", async () => {
      const products = await catalog.listProducts();

      expect(products.map((p) => p.slug)).toEqual([
        "trail",
        "duffel",
        "court",
        "tote",
        "tee",
      ]);
    });

    it("filters products by category, keeping their order", async () => {
      expect(await slugs("shoes")).toEqual(["trail", "court", "tee"]);
      expect(await slugs("bags")).toEqual(["duffel", "tote"]);
    });

    it("lists nothing for an unknown category", async () => {
      expect(await slugs("hats")).toEqual([]);
    });

    it("lists a category that has no products, with no products", async () => {
      expect(await catalog.listCategories()).toContainEqual({
        slug: "empty",
        name: "Empty",
      });
      expect(await slugs("empty")).toEqual([]);
    });

    it("finds a product by slug with its category", async () => {
      expect(await catalog.getProductBySlug("duffel")).toMatchObject({
        slug: "duffel",
        name: "Product duffel",
        description: "Description of duffel.",
        category: { slug: "bags", name: "Bags" },
      });
    });

    it.each([
      ["a draft product", "draft"],
      ["an archived product", "archived"],
      ["a product with no active variant", "withdrawn"],
    ])("hides %s in lists and by slug", async (_case, slug) => {
      expect(await slugs()).not.toContain(slug);
      expect(await catalog.getProductBySlug(slug)).toBeNull();
    });

    it("omits inactive variants", async () => {
      const product = await catalog.getProductBySlug("tote");

      expect(product?.variants.map((v) => v.optionValues)).toEqual([["M"]]);
    });

    it("derives availability from stock", async () => {
      const product = await catalog.getProductBySlug("tee");

      expect(product?.variants.map((v) => v.availability)).toEqual([
        "out-of-stock",
        "available",
        "out-of-stock",
      ]);
    });

    it("keeps variants in their defined order, with price", async () => {
      const product = await catalog.getProductBySlug("tee");

      expect(product?.variants.map((v) => [v.id.slice(-2), v.price])).toEqual([
        ["12", 250000],
        ["10", 100000],
        ["11", 100000],
      ]);
    });

    it.each([
      ["no options", "trail", [], [[]]],
      ["one option", "tote", ["Size"], [["M"]]],
      [
        "two options",
        "tee",
        ["Size", "Color"],
        [
          ["M", "Red"],
          ["S", "Red"],
          ["S", "Blue"],
        ],
      ],
    ])("returns a product with %s", async (_case, slug, names, values) => {
      const product = await catalog.getProductBySlug(slug);

      expect(product?.optionNames).toEqual(names);
      expect(product?.variants.map((v) => v.optionValues)).toEqual(values);
    });

    // Guard: the adapter already returns null for a slug it does not have.
    it("returns null for an unknown slug", async () => {
      expect(await catalog.getProductBySlug("missing")).toBeNull();
    });

    // Guard: the factory copies named fields, so no internal fact can leak.
    it("exposes exactly the public fields", async () => {
      const keys = (value: object) => Object.keys(value).sort();
      const products = await catalog.listProducts();
      const found = await catalog.getProductBySlug("tee");
      expect(products).toHaveLength(5);

      for (const category of await catalog.listCategories()) {
        expect(keys(category)).toEqual(["name", "slug"]);
      }
      for (const product of [...products, found!]) {
        expect(keys(product)).toEqual([
          "category",
          "description",
          "name",
          "optionNames",
          "slug",
          "variants",
        ]);
        expect(keys(product.category)).toEqual(["name", "slug"]);
        for (const variant of product.variants) {
          expect(keys(variant)).toEqual([
            "availability",
            "id",
            "optionValues",
            "price",
          ]);
        }
      }
    });
  });
}
