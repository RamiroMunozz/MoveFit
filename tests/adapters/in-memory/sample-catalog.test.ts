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

describe("catálogo de muestra", () => {
  it("tiene exactamente las tres categorías", async () => {
    expect(await catalog.listCategories()).toEqual([
      { slug: "suplementos", name: "Suplementos", subcategorias: [] },
      {
        slug: "indumentaria",
        name: "Indumentaria",
        subcategorias: [
          { slug: "mujer", name: "Mujer" },
          { slug: "hombre", name: "Hombre" },
        ],
      },
      { slug: "accesorios", name: "Accesorios", subcategorias: [] },
    ]);
  });

  it.each(["suplementos", "indumentaria", "accesorios"])(
    "tiene un producto publicado en %s",
    async (categorySlug) => {
      const inCategory = await catalog.listProducts({ categorySlug });

      expect(inCategory.length).toBeGreaterThan(0);
    },
  );

  it.each<[string, (product: Product) => boolean]>([
    ["dos opciones", (p) => p.optionNames.length === 2],
    ["ninguna opción", (p) => p.optionNames.length === 0],
    ["variantes con precios distintos", (p) => prices(p).size > 1],
    [
      "ninguna variante disponible",
      (p) => p.variants.every((v) => v.availability === "out-of-stock"),
    ],
    [
      "una combinación de opciones faltante",
      (p) => {
        if (p.optionNames.length !== 2) return false;
        const first = new Set(p.variants.map((v) => v.optionValues[0]));
        const second = new Set(p.variants.map((v) => v.optionValues[1]));
        return p.variants.length < first.size * second.size;
      },
    ],
  ])("tiene un producto con %s", (_case, matches) => {
    expect(products.filter(matches)).not.toEqual([]);
  });

  it("tiene un producto publicado cuya variante más barata está inactiva", () => {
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

  it("tiene un producto en borrador que está oculto", async () => {
    const draft = sampleCatalog.products.find((p) => p.status === "draft");

    expect(draft).toBeDefined();
    expect(await catalog.getProductBySlug(draft!.slug)).toBeNull();
  });

  it("tiene una cantidad de stock distintiva para buscar en las respuestas", () => {
    const stocks = sampleCatalog.products.flatMap((p) =>
      p.variants.map((v) => v.stock),
    );

    expect(stocks.filter((stock) => stock === 48271)).toHaveLength(1);
  });

  // La base de datos guarda los id de variante como uuid.
  it("son datos de muestra con un UUID distinto en cada variante", () => {
    const ids = sampleCatalog.products.flatMap((p) =>
      p.variants.map((v) => v.id),
    );

    expect(sampleCatalog.origin).toBe("sample");
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });

  it("indica en cada descripción que el producto es de muestra", () => {
    expect(sampleCatalog.products).toHaveLength(7);
    for (const product of sampleCatalog.products) {
      expect(product.description).toContain("de muestra");
    }
  });

  it("tiene un producto en una subcategoría junto a uno directo", () => {
    const clothing = products.filter((p) => p.category.slug === "indumentaria");

    expect(clothing.map((p) => [p.slug, p.subcategoria?.slug ?? null])).toEqual(
      [
        ["remera", null],
        ["calza", "mujer"],
      ],
    );
  });

  it("tiene productos con una marca ficticia y otros sin marca", () => {
    expect(products.map((product) => [product.slug, product.marca])).toEqual([
      ["proteina-en-polvo", "Velquira"],
      ["barra-de-cereal", "Velquira"],
      ["remera", "Zolvenda"],
      ["calza", "Zolvenda"],
      ["botella", null],
      ["banda-elastica", null],
    ]);
  });

  it("tiene un producto con varias imágenes, uno con una y otros sin ninguna", () => {
    expect(products.map((p) => [p.slug, p.imagenes.length])).toEqual([
      ["proteina-en-polvo", 0],
      ["barra-de-cereal", 0],
      ["remera", 3],
      ["calza", 0],
      ["botella", 1],
      ["banda-elastica", 0],
    ]);
  });

  // La remera muestra ambos textos alternativos: el propio y el numerado.
  it("tiene imágenes descritas y una sin descripción", () => {
    const remera = products.find((p) => p.slug === "remera")!;

    expect(remera.imagenes.map((imagen) => imagen.textoAlternativo)).toEqual([
      "vista de frente",
      null,
      "detalle de la tela",
    ]);
  });
});
