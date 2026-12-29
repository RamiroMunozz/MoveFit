import { describe, expect, it } from "vitest";
import { createProduct, type VariantInput } from "@/domain/catalog/product";
import { selectVariant } from "@/domain/catalog/selection";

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
