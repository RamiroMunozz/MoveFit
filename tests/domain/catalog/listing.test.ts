import { describe, expect, it } from "vitest";
import { listingPrice, productAvailability } from "@/domain/catalog/listing";
import { createProduct, type Availability } from "@/domain/catalog/product";

/** A product whose variants have the given [price, availability] pairs. */
function productWith(...variants: [number, Availability][]) {
  return createProduct({
    slug: "remera",
    name: "Remera",
    description: "Remera de muestra.",
    category: { slug: "indumentaria", name: "Indumentaria" },
    optionNames: ["Talle"],
    variants: variants.map(([price, availability], index) => ({
      id: `v${index}`,
      optionValues: [`T${index}`],
      price,
      availability,
    })),
  });
}

describe("productAvailability", () => {
  it("is available when any variant is available", () => {
    const product = productWith(
      [900000, "out-of-stock"],
      [1100000, "available"],
    );

    expect(productAvailability(product)).toBe("available");
  });

  it("is out of stock when no variant is available", () => {
    const product = productWith(
      [900000, "out-of-stock"],
      [1100000, "out-of-stock"],
    );

    expect(productAvailability(product)).toBe("out-of-stock");
  });
});

describe("listingPrice", () => {
  it.each<[string, [number, Availability][], number, boolean]>([
    [
      "the lowest price with from when prices differ",
      [
        [1200000, "available"],
        [1000000, "available"],
      ],
      1000000,
      true,
    ],
    [
      "a shared price without from",
      [
        [800000, "available"],
        [800000, "available"],
      ],
      800000,
      false,
    ],
    [
      "the price in stock when the cheapest is out of stock",
      [
        [900000, "out-of-stock"],
        [1100000, "available"],
      ],
      1100000,
      false,
    ],
    [
      "the lowest of all prices when none is available",
      [
        [1100000, "out-of-stock"],
        [900000, "out-of-stock"],
      ],
      900000,
      true,
    ],
  ])("shows %s", (_case, variants, amount, from) => {
    expect(listingPrice(productWith(...variants))).toEqual({ amount, from });
  });
});
