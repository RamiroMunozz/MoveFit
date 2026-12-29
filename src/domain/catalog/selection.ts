import type { Product, Variant } from "./product";

export interface OptionChoice {
  readonly value: string;
  readonly selected: boolean;
  /** The variant this value leads to, or null when it is not selectable. */
  readonly target: Variant | null;
}

export interface OptionGroup {
  readonly name: string;
  readonly choices: readonly OptionChoice[];
}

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

/** Zero, one or two groups; values appear once, in variant order. */
export function optionGroups(
  product: Product,
  selected: Variant,
): readonly OptionGroup[] {
  return product.optionNames.map((name, option) => ({
    name,
    choices: valuesOf(product, option).map((value) => ({
      value,
      selected: selected.optionValues[option] === value,
      target: targetOf(product, selected, option, value),
    })),
  }));
}

function valuesOf(product: Product, option: number): readonly string[] {
  // createProduct guarantees one value per option in every variant.
  return [
    ...new Set(
      product.variants.map((variant) => variant.optionValues[option] as string),
    ),
  ];
}

/**
 * The first option is always selectable: it keeps the second value when that
 * combination exists, even without stock. The second one only combines with the
 * selected first value.
 */
function targetOf(
  product: Product,
  selected: Variant,
  option: number,
  value: string,
): Variant | null {
  const candidates = product.variants.filter(
    (variant) =>
      variant.optionValues[option] === value &&
      (option === 0 || variant.optionValues[0] === selected.optionValues[0]),
  );
  const [first, ...rest] = candidates;
  if (!first) {
    return null;
  }
  return (
    candidates.find(
      (variant) => variant.optionValues[1] === selected.optionValues[1],
    ) ?? firstAvailableOrFirst([first, ...rest])
  );
}
