import { describe, expect, it } from "vitest";
import { createProduct, type VariantInput } from "@/domain/catalog/product";
import { optionGroups, selectVariant } from "@/domain/catalog/selection";

function variant(
  id: string,
  availability: VariantInput["availability"],
): VariantInput {
  return { id, optionValues: [id], price: 1000, availability };
}

function productWith(...variants: VariantInput[]) {
  return createProduct({
    slug: "sample",
    name: "Sample",
    description: "Sample product.",
    category: { slug: "accesorios", name: "Accesorios" },
    subcategoria: null,
    marca: null,
    imagenes: [],
    optionNames: ["Largo"],
    variants,
  });
}

describe("selectVariant", () => {
  const product = productWith(
    variant("short", "out-of-stock"),
    variant("medium", "available"),
    variant("long", "available"),
  );

  it("selecciona la primera variante disponible si no se pide ninguna", () => {
    expect(selectVariant(product).id).toBe("medium");
  });

  it("selecciona la primera variante activa si ninguna está disponible", () => {
    const soldOut = productWith(
      variant("short", "out-of-stock"),
      variant("long", "out-of-stock"),
    );

    expect(selectVariant(soldOut).id).toBe("short");
  });

  it("vuelve a la variante inicial ante un id desconocido", () => {
    expect(selectVariant(product, "huge").id).toBe("medium");
  });

  it.each(["long", "short"])("selecciona la variante pedida %s", (id) => {
    expect(selectVariant(product, id).id).toBe(id);
  });
});

describe("optionGroups", () => {
  // Los id se leen como "talle-color". No existe "M / Azul" y solo hay stock
  // donde se indica.
  function shirt(stocked: readonly string[]) {
    return createProduct({
      slug: "shirt",
      name: "Shirt",
      description: "Sample product.",
      category: { slug: "indumentaria", name: "Indumentaria" },
      subcategoria: null,
      marca: null,
      imagenes: [],
      optionNames: ["Talle", "Color"],
      variants: (
        [
          ["S", "Negro"],
          ["S", "Azul"],
          ["M", "Negro"],
        ] as const
      ).map(([size, color]) => ({
        id: `${size}-${color}`,
        optionValues: [size, color],
        price: 1000,
        availability: stocked.includes(`${size}-${color}`)
          ? "available"
          : "out-of-stock",
      })),
    });
  }

  // Cada opción como [valor, seleccionado, id de la variante a la que lleva].
  function choices(stocked: readonly string[], selectedId: string) {
    const product = shirt(stocked);

    return optionGroups(product, selectVariant(product, selectedId)).map(
      (group) => [
        group.name,
        group.choices.map((choice) => [
          choice.value,
          choice.selected,
          choice.target?.id ?? null,
        ]),
      ],
    );
  }

  it("nombra cada opción y lista sus valores una vez, en orden de variante", () => {
    expect(choices(["S-Negro"], "S-Negro")).toEqual([
      [
        "Talle",
        [
          ["S", true, "S-Negro"],
          ["M", false, "M-Negro"],
        ],
      ],
      [
        "Color",
        [
          ["Negro", true, "S-Negro"],
          ["Azul", false, "S-Azul"],
        ],
      ],
    ]);
  });

  it("marca una combinación faltante como no seleccionable", () => {
    expect(choices(["M-Negro"], "M-Negro")[1]).toEqual([
      "Color",
      [
        ["Negro", true, "M-Negro"],
        ["Azul", false, null],
      ],
    ]);
  });

  it("pasa a una combinación existente cuando el segundo valor es imposible", () => {
    expect(choices(["S-Azul"], "S-Azul")[0]).toEqual([
      "Talle",
      [
        ["S", true, "S-Azul"],
        ["M", false, "M-Negro"],
      ],
    ]);
  });

  it("conserva el segundo valor aunque esa combinación no tenga stock", () => {
    expect(choices(["S-Azul", "M-Negro"], "M-Negro")[0]).toEqual([
      "Talle",
      [
        ["S", false, "S-Negro"],
        ["M", true, "M-Negro"],
      ],
    ]);
  });

  it.each([
    { stocked: ["M-Large"], expected: "M-Large" },
    { stocked: [], expected: "M-Small" },
  ])(
    "se ajusta a $expected cuando el nuevo primer valor tiene stock en $stocked",
    ({ stocked, expected }) => {
      const product = createProduct({
        slug: "kit",
        name: "Kit",
        description: "Sample product.",
        category: { slug: "accesorios", name: "Accesorios" },
        subcategoria: null,
        marca: null,
        imagenes: [],
        optionNames: ["Talle", "Largo"],
        variants: (
          [
            ["S", "Extra"],
            ["M", "Small"],
            ["M", "Large"],
          ] as const
        ).map(([size, length]) => ({
          id: `${size}-${length}`,
          optionValues: [size, length],
          price: 1000,
          availability: (stocked as string[]).includes(`${size}-${length}`)
            ? "available"
            : "out-of-stock",
        })),
      });

      const [sizes] = optionGroups(product, selectVariant(product, "S-Extra"));

      expect(sizes?.choices[1]?.target?.id).toBe(expected);
    },
  );

  // Cada grupo como pares [valor, agotado].
  function soldOutValues(stocked: readonly string[], selectedId: string) {
    const product = shirt(stocked);

    return optionGroups(product, selectVariant(product, selectedId)).map(
      (group) => group.choices.map((choice) => [choice.value, choice.soldOut]),
    );
  }

  it("no marca agotado un primer valor mientras otra combinación tenga stock", () => {
    // "S" lleva a "S / Negro", que no tiene stock, pero "S / Azul" sí.
    expect(soldOutValues(["S-Azul", "M-Negro"], "M-Negro")[0]).toEqual([
      ["S", false],
      ["M", false],
    ]);
  });

  it("marca agotado un primer valor cuando ninguna de sus combinaciones tiene stock", () => {
    expect(soldOutValues(["M-Negro"], "M-Negro")[0]).toEqual([
      ["S", true],
      ["M", false],
    ]);
  });

  it("evalúa un segundo valor solo con el primer valor seleccionado", () => {
    expect(soldOutValues(["S-Azul", "M-Negro"], "S-Azul")[1]).toEqual([
      ["Negro", true],
      ["Azul", false],
    ]);
  });

  it("ofrece todos los valores de una única opción", () => {
    const product = productWith(
      variant("short", "out-of-stock"),
      variant("long", "out-of-stock"),
    );
    const [lengths] = optionGroups(product, selectVariant(product));

    expect(lengths?.choices.map((choice) => choice.target?.id)).toEqual([
      "short",
      "long",
    ]);
  });

  it("no devuelve grupos para un producto sin opciones", () => {
    const product = createProduct({
      slug: "bottle",
      name: "Bottle",
      description: "Sample product.",
      category: { slug: "accesorios", name: "Accesorios" },
      subcategoria: null,
      marca: null,
      imagenes: [],
      optionNames: [],
      variants: [
        { id: "only", optionValues: [], price: 1000, availability: "available" },
      ],
    });

    expect(optionGroups(product, selectVariant(product))).toEqual([]);
  });
});
