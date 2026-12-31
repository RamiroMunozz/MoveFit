import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  CatalogSeed,
  ProductRecord,
  VariantRecord,
} from "@/domain/catalog/record";
import type { CatalogRepository } from "@/domain/catalog/repository";

/** Producto publicado con una variante activa y sin opciones. */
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
    slugSubcategoria: null,
    marca: null,
    imagenes: [],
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

// El orden de visualización difiere a propósito del alfabético.
const seed: CatalogSeed = {
  origin: "sample",
  categories: [
    {
      slug: "shoes",
      name: "Shoes",
      subcategorias: [
        { slug: "running", name: "Running" },
        { slug: "casual", name: "Casual" },
      ],
    },
    // Repite un slug de shoes: cada subcategoría pertenece a su categoría.
    {
      slug: "bags",
      name: "Bags",
      subcategorias: [
        { slug: "running", name: "Running bags" },
        { slug: "bare", name: "Bare" },
      ],
    },
    { slug: "empty", name: "Empty", subcategorias: [] },
  ],
  products: [
    {
      ...record("trail", "shoes", "00000000-0000-4000-8000-000000000001"),
      slugSubcategoria: "running",
      marca: "Fixture brand A",
      // El orden de las imágenes difiere a propósito del de sus rutas.
      imagenes: [
        {
          ruta: `sample/${"b".repeat(64)}.webp`,
          textoAlternativo: "Fixture front view",
        },
        { ruta: `sample/${"a".repeat(64)}.png`, textoAlternativo: null },
      ],
    },
    {
      ...record("duffel", "bags", "00000000-0000-4000-8000-000000000002"),
      slugSubcategoria: "running",
    },
    {
      ...record("draft", "shoes", "00000000-0000-4000-8000-000000000004"),
      status: "draft",
    },
    {
      ...record("court", "shoes", "00000000-0000-4000-8000-000000000003"),
      marca: "Fixture brand A",
    },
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
      slugSubcategoria: "casual",
      marca: "Fixture brand B",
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

/** El mismo catálogo con otro origen y solo esos productos. */
function seedDe(
  origin: CatalogSeed["origin"],
  slugs: readonly string[],
): CatalogSeed {
  return {
    ...seed,
    origin,
    products: seed.products.filter((product) => slugs.includes(product.slug)),
  };
}

/** El comportamiento de toda fuente del catálogo. Las pruebas solo leen. */
export function describeCatalogRepository(
  name: string,
  create: (seed: CatalogSeed) => Promise<CatalogRepository>,
): void {
  describe(`repositorio de catálogo ${name}`, () => {
    let catalog: CatalogRepository;

    beforeAll(async () => {
      catalog = await create(seed);
    });

    async function slugs(categorySlug?: string, slugSubcategoria?: string) {
      const products = await catalog.listProducts(
        categorySlug === undefined
          ? undefined
          : { categorySlug, slugSubcategoria },
      );
      return products.map((product) => product.slug);
    }

    it("lista las categorías en orden de visualización", async () => {
      expect(await catalog.listCategories()).toEqual(seed.categories);
    });

    it("lista los productos en orden de visualización", async () => {
      const products = await catalog.listProducts();

      expect(products.map((p) => p.slug)).toEqual([
        "trail",
        "duffel",
        "court",
        "tote",
        "tee",
      ]);
    });

    it("filtra los productos por categoría sin cambiar su orden", async () => {
      expect(await slugs("shoes")).toEqual(["trail", "court", "tee"]);
      expect(await slugs("bags")).toEqual(["duffel", "tote"]);
    });

    it("no lista nada para una categoría desconocida", async () => {
      expect(await slugs("hats")).toEqual([]);
    });

    it("lista una categoría sin productos, sin productos", async () => {
      expect(await catalog.listCategories()).toContainEqual({
        slug: "empty",
        name: "Empty",
        subcategorias: [],
      });
      expect(await slugs("empty")).toEqual([]);
    });

    it("encuentra un producto por slug con su categoría", async () => {
      expect(await catalog.getProductBySlug("duffel")).toMatchObject({
        slug: "duffel",
        name: "Product duffel",
        description: "Description of duffel.",
        category: { slug: "bags", name: "Bags" },
      });
    });

    // court no tiene subcategoría y aparece junto a los descendientes, una vez.
    it("lista cada subcategoría solo con sus propios productos", async () => {
      expect(await slugs("shoes", "running")).toEqual(["trail"]);
      expect(await slugs("shoes", "casual")).toEqual(["tee"]);
      expect(await slugs("bags", "running")).toEqual(["duffel"]);
      expect(await slugs("bags", "bare")).toEqual([]);
    });

    it.each([
      ["desconocida", "shoes", "sandals"],
      ["de otra categoría", "bags", "casual"],
    ])(
      "no lista nada para una subcategoría %s",
      async (_case, category, subcategoria) => {
        expect(await slugs(category, subcategoria)).toEqual([]);
      },
    );

    it("devuelve la subcategoría de cada producto, o null", async () => {
      const products = await catalog.listProducts();

      expect(products.map((p) => [p.slug, p.subcategoria])).toEqual([
        ["trail", { slug: "running", name: "Running" }],
        ["duffel", { slug: "running", name: "Running bags" }],
        ["court", null],
        ["tote", null],
        ["tee", { slug: "casual", name: "Casual" }],
      ]);
      expect((await catalog.getProductBySlug("tee"))?.subcategoria).toEqual({
        slug: "casual",
        name: "Casual",
      });
      expect((await catalog.getProductBySlug("court"))?.subcategoria).toBeNull();
    });

    it("devuelve la marca de cada producto, o null cuando no tiene", async () => {
      const products = await catalog.listProducts();

      expect(products.map((p) => [p.slug, p.marca])).toEqual([
        ["trail", "Fixture brand A"],
        ["duffel", null],
        ["court", "Fixture brand A"],
        ["tote", null],
        ["tee", "Fixture brand B"],
      ]);
      expect((await catalog.getProductBySlug("tee"))?.marca).toBe(
        "Fixture brand B",
      );
      expect((await catalog.getProductBySlug("duffel"))?.marca).toBeNull();
    });

    it("devuelve las imágenes de cada producto en su orden", async () => {
      const expected = seed.products[0]!.imagenes;
      const products = await catalog.listProducts();

      expect(products.map((p) => [p.slug, p.imagenes])).toEqual([
        ["trail", expected],
        ["duffel", []],
        ["court", []],
        ["tote", []],
        ["tee", []],
      ]);
      expect((await catalog.getProductBySlug("trail"))?.imagenes).toEqual(
        expected,
      );
    });

    it.each([
      ["un producto en borrador", "draft"],
      ["un producto archivado", "archived"],
      ["un producto sin variantes activas", "withdrawn"],
    ])("oculta %s en las listas y por slug", async (_case, slug) => {
      expect(await slugs()).not.toContain(slug);
      expect(await catalog.getProductBySlug(slug)).toBeNull();
    });

    it("omite las variantes inactivas", async () => {
      const product = await catalog.getProductBySlug("tote");

      expect(product?.variants.map((v) => v.optionValues)).toEqual([["M"]]);
    });

    it("deriva la disponibilidad del stock", async () => {
      const product = await catalog.getProductBySlug("tee");

      expect(product?.variants.map((v) => v.availability)).toEqual([
        "out-of-stock",
        "available",
        "out-of-stock",
      ]);
    });

    it("mantiene las variantes en su orden definido, con precio", async () => {
      const product = await catalog.getProductBySlug("tee");

      expect(product?.variants.map((v) => [v.id.slice(-2), v.price])).toEqual([
        ["12", 250000],
        ["10", 100000],
        ["11", 100000],
      ]);
    });

    it.each([
      ["ninguna opción", "trail", [], [[]]],
      ["una opción", "tote", ["Size"], [["M"]]],
      [
        "dos opciones",
        "tee",
        ["Size", "Color"],
        [
          ["M", "Red"],
          ["S", "Red"],
          ["S", "Blue"],
        ],
      ],
    ])("devuelve un producto con %s", async (_case, slug, names, values) => {
      const product = await catalog.getProductBySlug(slug);

      expect(product?.optionNames).toEqual(names);
      expect(product?.variants.map((v) => v.optionValues)).toEqual(values);
    });

    it("avisa que los productos visibles son de muestra", async () => {
      expect(await catalog.origenDelAviso()).toBe("sample");
    });

    // Guarda: el adaptador ya devuelve null para un slug que no tiene.
    it("devuelve null para un slug desconocido", async () => {
      expect(await catalog.getProductBySlug("missing")).toBeNull();
    });

    // Guarda: la fábrica copia campos con nombre, así no se filtran datos internos.
    it("expone exactamente los campos públicos", async () => {
      const keys = (value: object) => Object.keys(value).sort();
      const products = await catalog.listProducts();
      const found = await catalog.getProductBySlug("tee");
      expect(products).toHaveLength(5);

      for (const category of await catalog.listCategories()) {
        expect(keys(category)).toEqual(["name", "slug", "subcategorias"]);
        for (const subcategoria of category.subcategorias) {
          expect(keys(subcategoria)).toEqual(["name", "slug"]);
        }
      }
      for (const product of [...products, found!]) {
        expect(keys(product)).toEqual([
          "category",
          "description",
          "imagenes",
          "marca",
          "name",
          "optionNames",
          "slug",
          "subcategoria",
          "variants",
        ]);
        expect(keys(product.category)).toEqual(["name", "slug"]);
        for (const imagen of product.imagenes) {
          expect(keys(imagen)).toEqual(["ruta", "textoAlternativo"]);
        }
        if (product.subcategoria) {
          expect(keys(product.subcategoria)).toEqual(["name", "slug"]);
        }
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

  // Va después: cada caso reemplaza los datos de la fuente.
  describe(`aviso según los datos visibles ${name}`, () => {
    // Sin productos no queda ninguna fila demo para las pruebas siguientes.
    afterAll(() => create(seedDe("demo", [])));

    it("es de demostración cuando hay un producto demo visible", async () => {
      const demo = await create(seedDe("demo", ["court", "draft"]));

      expect(await demo.origenDelAviso()).toBe("demo");
      expect(Object.keys((await demo.listProducts())[0]!)).not.toContain(
        "origin",
      );
    });

    it.each([
      ["sus productos demo están ocultos", "demo"],
      ["sus productos de muestra están ocultos", "sample"],
    ] as const)("no avisa cuando %s", async (_caso, origin) => {
      const oculto = await create(
        seedDe(origin, ["draft", "archived", "withdrawn"]),
      );

      expect(await oculto.origenDelAviso()).toBeNull();
    });

    it("no avisa cuando solo hay productos del dueño", async () => {
      const tienda = await create(seedDe("store", ["court"]));

      expect(await tienda.listProducts()).toHaveLength(1);
      expect(await tienda.origenDelAviso()).toBeNull();
    });

    it("no avisa cuando no hay productos", async () => {
      const vacio = await create(seedDe("sample", []));

      expect(await vacio.origenDelAviso()).toBeNull();
    });
  });
}
