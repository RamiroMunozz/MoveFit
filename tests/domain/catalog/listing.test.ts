import { describe, expect, it } from "vitest";
import { listingPrice, productAvailability } from "@/domain/catalog/listing";
import { createProduct, type Availability } from "@/domain/catalog/product";

/** Un producto cuyas variantes tienen los pares [precio, disponibilidad] dados. */
function productWith(...variants: [number, Availability][]) {
  return createProduct({
    slug: "remera",
    name: "Remera",
    description: "Remera de muestra.",
    category: { slug: "indumentaria", name: "Indumentaria" },
    subcategoria: null,
    marca: null,
    imagenes: [],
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
  it("está disponible cuando alguna variante lo está", () => {
    const product = productWith(
      [900000, "out-of-stock"],
      [1100000, "available"],
    );

    expect(productAvailability(product)).toBe("available");
  });

  it("está sin stock cuando ninguna variante está disponible", () => {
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
      "el precio más bajo con from cuando los precios difieren",
      [
        [1200000, "available"],
        [1000000, "available"],
      ],
      1000000,
      true,
    ],
    [
      "un precio común sin from",
      [
        [800000, "available"],
        [800000, "available"],
      ],
      800000,
      false,
    ],
    [
      "el precio con stock cuando el más barato no tiene",
      [
        [900000, "out-of-stock"],
        [1100000, "available"],
      ],
      1100000,
      false,
    ],
    [
      "el menor de todos los precios cuando ninguna está disponible",
      [
        [1100000, "out-of-stock"],
        [900000, "out-of-stock"],
      ],
      900000,
      true,
    ],
  ])("muestra %s", (_case, variants, amount, from) => {
    expect(listingPrice(productWith(...variants))).toEqual({ amount, from });
  });
});
