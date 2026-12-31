import { describe, expect, it, vi } from "vitest";
import { createSupabaseCatalog } from "@/adapters/supabase/catalog";
import { createSupabaseClient } from "@/adapters/supabase/client";

// La API se simula en la red, así el cliente real interpreta las respuestas.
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
    subcategoria: { slug: "running", name: "Running" } as {
      slug: string;
      name: string;
    } | null,
    marca: { nombre: "Fixture brand" } as { nombre: string } | null,
    imagenes: [
      { ruta: "sample/b.webp", texto_alternativo: "Front view" as string | null },
      { ruta: "sample/a.png", texto_alternativo: null },
    ],
    variants: [
      { id: `${slug}-s`, option_values: ["S"], price_centavos: price, in_stock: true },
      { id: `${slug}-m`, option_values: ["M"], price_centavos: 100, in_stock: false },
    ],
  };
}

describe("mapeo de filas", () => {
  it("construye un producto, con la disponibilidad según in_stock", async () => {
    const found = await catalogAnswering([row("tee")]).getProductBySlug("tee");

    expect(found).toEqual({
      slug: "tee",
      name: "Product tee",
      description: "A fictional product.",
      category: { slug: "shoes", name: "Shoes" },
      marca: "Fixture brand",
      subcategoria: { slug: "running", name: "Running" },
      optionNames: ["Size"],
      imagenes: [
        { ruta: "sample/b.webp", textoAlternativo: "Front view" },
        { ruta: "sample/a.png", textoAlternativo: null },
      ],
      variants: [
        { id: "tee-s", optionValues: ["S"], price: 250000, availability: "available" },
        { id: "tee-m", optionValues: ["M"], price: 100, availability: "out-of-stock" },
      ],
    });
  });

  it("deja la marca en null cuando el producto no tiene", async () => {
    const catalog = catalogAnswering([{ ...row("tee"), marca: null }]);

    expect((await catalog.getProductBySlug("tee"))?.marca).toBeNull();
  });

  it("deja la subcategoría en null cuando el producto no tiene", async () => {
    const catalog = catalogAnswering([{ ...row("tee"), subcategoria: null }]);

    expect((await catalog.getProductBySlug("tee"))?.subcategoria).toBeNull();
  });

  it("anida cada subcategoría bajo su categoría, en orden", async () => {
    const stored = (id: string, padre_id: string | null) => ({
      id,
      slug: id,
      name: id,
      padre_id,
    });
    const catalog = catalogAnswering([
      stored("a", null),
      stored("b1", "b"),
      stored("b", null),
      stored("b2", "b"),
    ]);

    expect(await catalog.listCategories()).toEqual([
      { slug: "a", name: "a", subcategorias: [] },
      {
        slug: "b",
        name: "b",
        subcategorias: [
          { slug: "b1", name: "b1" },
          { slug: "b2", name: "b2" },
        ],
      },
    ]);
  });

  it.each([
    ["listCategories", (c: ReturnType<typeof catalogAnswering>) => c.listCategories()],
    ["listProducts", (c: ReturnType<typeof catalogAnswering>) => c.listProducts()],
    ["getProductBySlug", (c: ReturnType<typeof catalogAnswering>) => c.getProductBySlug("tee")],
    ["origenDelAviso", (c: ReturnType<typeof catalogAnswering>) => c.origenDelAviso()],
  ])("rechaza cuando la API responde %s con un error", async (_, read) => {
    const catalog = catalogAnswering(
      { code: "42501", message: "permission denied" },
      { status: 401 },
    );

    await expect(read(catalog)).rejects.toThrow("permission denied");
  });
});

describe("una fila mal formada", () => {
  // Un precio fraccionario no se puede guardar, pero el adaptador no depende de eso.
  const rows = [row("good"), row("bad", 100.5)];

  it("queda fuera de la lista y se informa", async () => {
    const onInvalidProduct = vi.fn();
    const catalog = catalogAnswering(rows, { onInvalidProduct });

    const products = await catalog.listProducts();

    expect(products.map((p) => p.slug)).toEqual(["good"]);
    expect(onInvalidProduct.mock.calls).toEqual([
      ["bad", expect.any(RangeError)],
    ]);
  });

  it("hace fallar su propia página en vez de ser desconocida", async () => {
    const catalog = catalogAnswering([row("bad", 100.5)]);

    await expect(catalog.getProductBySlug("bad")).rejects.toThrow(RangeError);
  });

  it("se informa en la consola por defecto", async () => {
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
