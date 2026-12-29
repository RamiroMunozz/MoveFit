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

  it("selects the first available variant when none is requested", () => {
    expect(selectVariant(product).id).toBe("medium");
  });

  it("selects the first active variant when none is available", () => {
    const soldOut = productWith(
      variant("short", "out-of-stock"),
      variant("long", "out-of-stock"),
    );

    expect(selectVariant(soldOut).id).toBe("short");
  });

  it("falls back to the initial variant for an unknown id", () => {
    expect(selectVariant(product, "huge").id).toBe("medium");
  });

  it.each(["long", "short"])("selects the requested variant %s", (id) => {
    expect(selectVariant(product, id).id).toBe(id);
  });
});

describe("optionGroups", () => {
  // Ids read as "size-color". There is no "M / Azul", and there is stock only
  // where noted.
  function shirt(stocked: readonly string[]) {
    return createProduct({
      slug: "shirt",
      name: "Shirt",
      description: "Sample product.",
      category: { slug: "indumentaria", name: "Indumentaria" },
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

  // Each choice as [value, selected, id of the variant it leads to].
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

  it("names each option and lists its values once, in variant order", () => {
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

  it("marks a missing combination as not selectable", () => {
    expect(choices(["M-Negro"], "M-Negro")[1]).toEqual([
      "Color",
      [
        ["Negro", true, "M-Negro"],
        ["Azul", false, null],
      ],
    ]);
  });

  it("moves to an existing combination when the second value is impossible", () => {
    expect(choices(["S-Azul"], "S-Azul")[0]).toEqual([
      "Talle",
      [
        ["S", true, "S-Azul"],
        ["M", false, "M-Negro"],
      ],
    ]);
  });

  it("keeps the second value even when that combination has no stock", () => {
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
    "adjusts to $expected when the new first value has stock in $stocked",
    ({ stocked, expected }) => {
      const product = createProduct({
        slug: "kit",
        name: "Kit",
        description: "Sample product.",
        category: { slug: "accesorios", name: "Accesorios" },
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

  // Each group as [value, sold out] pairs.
  function soldOutValues(stocked: readonly string[], selectedId: string) {
    const product = shirt(stocked);

    return optionGroups(product, selectVariant(product, selectedId)).map(
      (group) => group.choices.map((choice) => [choice.value, choice.soldOut]),
    );
  }

  it("does not call a first value sold out while another combination has stock", () => {
    // "S" leads to "S / Negro", which has no stock, but "S / Azul" does.
    expect(soldOutValues(["S-Azul", "M-Negro"], "M-Negro")[0]).toEqual([
      ["S", false],
      ["M", false],
    ]);
  });

  it("calls a first value sold out when none of its combinations has stock", () => {
    expect(soldOutValues(["M-Negro"], "M-Negro")[0]).toEqual([
      ["S", true],
      ["M", false],
    ]);
  });

  it("judges a second value only with the selected first value", () => {
    expect(soldOutValues(["S-Azul", "M-Negro"], "S-Azul")[1]).toEqual([
      ["Negro", true],
      ["Azul", false],
    ]);
  });

  it("offers every value of a single option", () => {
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

  it("gives no groups for a product without options", () => {
    const product = createProduct({
      slug: "bottle",
      name: "Bottle",
      description: "Sample product.",
      category: { slug: "accesorios", name: "Accesorios" },
      optionNames: [],
      variants: [
        { id: "only", optionValues: [], price: 1000, availability: "available" },
      ],
    });

    expect(optionGroups(product, selectVariant(product))).toEqual([]);
  });
});
