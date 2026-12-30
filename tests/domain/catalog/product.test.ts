import { describe, expect, it } from "vitest";
import { createProduct } from "@/domain/catalog/product";

const validInput = {
  slug: "remera",
  name: "Remera",
  description: "Remera de muestra.",
  category: { slug: "indumentaria", name: "Indumentaria" },
  marca: "Marca Ejemplo",
  subcategoria: { slug: "remeras", name: "Remeras" },
  optionNames: ["Talle", "Color"],
  imagenes: [
    { ruta: "sample/b.webp", textoAlternativo: "vista de frente" },
    { ruta: "sample/a.png", textoAlternativo: null },
  ],
  variants: [
    {
      id: "v1",
      optionValues: ["S", "Negro"],
      price: 900000,
      availability: "available",
    },
    {
      id: "v2",
      optionValues: ["M", "Negro"],
      price: 1100000,
      availability: "out-of-stock",
    },
  ],
} as const;

describe("createProduct", () => {
  it("construye un producto con sus variantes en el orden dado", () => {
    expect(createProduct(validInput)).toEqual(validInput);
  });

  it("acepta un producto sin marca", () => {
    expect(createProduct({ ...validInput, marca: null }).marca).toBeNull();
  });

  it("acepta un producto sin subcategoría", () => {
    const product = createProduct({ ...validInput, subcategoria: null });

    expect(product.subcategoria).toBeNull();
  });

  it("acepta un producto sin imágenes", () => {
    expect(createProduct({ ...validInput, imagenes: [] }).imagenes).toEqual([]);
  });

  it("copia solo la ruta y el texto de cada imagen, en el orden dado", () => {
    const product = createProduct({
      ...validInput,
      imagenes: validInput.imagenes.map((imagen, posicion) => ({
        ...imagen,
        posicion,
      })),
    });

    expect(product.imagenes).toEqual(validInput.imagenes);
  });

  it("copia solo el slug y el nombre de las categorías", () => {
    const extra = { slug: "remeras", name: "Remeras", position: 3 };
    const product = createProduct({
      ...validInput,
      category: { ...validInput.category, ...{ subcategorias: [extra] } },
      subcategoria: extra,
    });

    expect(product.category).toEqual(validInput.category);
    expect(product.subcategoria).toEqual(validInput.subcategoria);
  });

  it("acepta una sola variante cuando no hay opciones", () => {
    const input = {
      ...validInput,
      optionNames: [],
      variants: [{ ...validInput.variants[0], optionValues: [] }],
    } as const;

    expect(createProduct(input)).toEqual(input);
  });
});

describe("invariantes de createProduct", () => {
  const [first, second] = validInput.variants;

  it.each([
    ["ninguna variante", { variants: [] }],
    [
      "menos valores de opción que opciones",
      { variants: [{ ...first, optionValues: ["S"] as const }] },
    ],
    [
      "más valores de opción que opciones",
      { optionNames: ["Talle"] as const, variants: [first] },
    ],
    [
      "una combinación de opciones repetida",
      { variants: [first, { ...second, optionValues: first.optionValues }] },
    ],
    ["un id de variante repetido", { variants: [first, { ...second, id: "v1" }] }],
    [
      "dos variantes sin opciones",
      {
        optionNames: [] as const,
        variants: [
          { ...first, optionValues: [] as const },
          { ...second, optionValues: [] as const },
        ],
      },
    ],
    ["un precio negativo", { variants: [{ ...first, price: -1 }] }],
    ["un precio fraccionario", { variants: [{ ...first, price: 100.5 }] }],
  ])("rechaza %s", (_case, override) => {
    expect(() => createProduct({ ...validInput, ...override })).toThrow();
  });

  it("no considera repetida una combinación solo porque los valores comparten texto", () => {
    const variants = [
      { ...first, optionValues: ["A,B", "C"] as const },
      { ...second, optionValues: ["A", "B,C"] as const },
    ];

    expect(createProduct({ ...validInput, variants }).variants).toHaveLength(2);
  });

  // Guarda: la fábrica copia campos con nombre, así que pasa en la primera ejecución.
  it("no copia datos adicionales como el stock", () => {
    const input = { ...validInput, variants: [{ ...first, stock: 7 }] };

    expect(createProduct(input).variants[0]).toStrictEqual(first);
  });
});
