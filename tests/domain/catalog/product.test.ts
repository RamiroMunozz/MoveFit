import { describe, expect, it } from "vitest";
import { createProduct } from "@/domain/catalog/product";

const validInput = {
  slug: "remera",
  name: "Remera",
  description: "Remera de muestra.",
  category: { slug: "indumentaria", name: "Indumentaria" },
  optionNames: ["Talle", "Color"],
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
  it("builds a product with its variants in the given order", () => {
    expect(createProduct(validInput)).toEqual(validInput);
  });

  it("accepts a single variant when there are no options", () => {
    const input = {
      ...validInput,
      optionNames: [],
      variants: [{ ...validInput.variants[0], optionValues: [] }],
    } as const;

    expect(createProduct(input)).toEqual(input);
  });
});

describe("createProduct invariants", () => {
  const [first, second] = validInput.variants;

  it.each([
    ["no variants", { variants: [] }],
    [
      "fewer option values than options",
      { variants: [{ ...first, optionValues: ["S"] as const }] },
    ],
    [
      "more option values than options",
      { optionNames: ["Talle"] as const, variants: [first] },
    ],
    [
      "a repeated option combination",
      { variants: [first, { ...second, optionValues: first.optionValues }] },
    ],
    ["a repeated variant id", { variants: [first, { ...second, id: "v1" }] }],
    [
      "two variants without options",
      {
        optionNames: [] as const,
        variants: [
          { ...first, optionValues: [] as const },
          { ...second, optionValues: [] as const },
        ],
      },
    ],
    ["a negative price", { variants: [{ ...first, price: -1 }] }],
    ["a fractional price", { variants: [{ ...first, price: 100.5 }] }],
  ])("rejects %s", (_case, override) => {
    expect(() => createProduct({ ...validInput, ...override })).toThrow();
  });

  it("does not repeat a combination just because the values share text", () => {
    const variants = [
      { ...first, optionValues: ["A,B", "C"] as const },
      { ...second, optionValues: ["A", "B,C"] as const },
    ];

    expect(createProduct({ ...validInput, variants }).variants).toHaveLength(2);
  });

  // Guard: the factory copies named fields, so this passes on first run.
  it("does not copy extra facts such as stock", () => {
    const input = { ...validInput, variants: [{ ...first, stock: 7 }] };

    expect(createProduct(input).variants[0]).toStrictEqual(first);
  });
});
