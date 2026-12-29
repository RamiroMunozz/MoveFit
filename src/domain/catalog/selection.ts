import type { Product, Variant } from "./product";

/**
 * The requested variant, or the initial one when the id is missing or unknown:
 * the first available variant, or the first active one if none is available.
 */
export function selectVariant(product: Product, variantId?: string): Variant {
  return (
    product.variants.find((variant) => variant.id === variantId) ??
    firstAvailableOrFirst(product.variants)
  );
}

function firstAvailableOrFirst(variants: Product["variants"]): Variant {
  return (
    variants.find((variant) => variant.availability === "available") ??
    variants[0]
  );
}
