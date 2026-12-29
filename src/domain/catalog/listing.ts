import { centavos, type Centavos } from "./money";
import type { Availability, Product, Variant } from "./product";

export function productAvailability(product: Product): Availability {
  return product.variants.some(isAvailable) ? "available" : "out-of-stock";
}

/**
 * The lowest price among the available variants, or among all of them when none
 * is available. `from` is true when those prices differ.
 */
export function listingPrice(product: Product): {
  amount: Centavos;
  from: boolean;
} {
  const available = product.variants.filter(isAvailable);
  const considered = available.length > 0 ? available : product.variants;
  const prices = considered.map((variant) => variant.price);
  const amount = centavos(Math.min(...prices));

  return { amount, from: prices.some((price) => price !== amount) };
}

function isAvailable(variant: Variant): boolean {
  return variant.availability === "available";
}
