import { centavos, type Centavos } from "./money";

export type Availability = "available" | "out-of-stock";

/** One entry per product option, so zero, one or two. */
export type OptionValues =
  | readonly []
  | readonly [string]
  | readonly [string, string];

export interface Category {
  readonly slug: string;
  readonly name: string;
}

export interface Variant {
  /** Opaque and stable. */
  readonly id: string;
  readonly optionValues: OptionValues;
  readonly price: Centavos;
  readonly availability: Availability;
}

export interface Product {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly category: Category;
  readonly optionNames: OptionValues;
  readonly variants: readonly [Variant, ...Variant[]];
}

/** A variant before validation: the price is a raw number of centavos. */
export interface VariantInput {
  readonly id: string;
  readonly optionValues: OptionValues;
  readonly price: number;
  readonly availability: Availability;
}

export interface ProductInput {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly category: Category;
  readonly optionNames: OptionValues;
  readonly variants: readonly VariantInput[];
}

// Fields are copied by name, so internal facts such as stock never leak.
export function createProduct(input: ProductInput): Product {
  assertOneValuePerOption(input);
  // Without options every combination is [], so this also allows one variant.
  assertUnique(input, "option combination", (variant) =>
    JSON.stringify(variant.optionValues),
  );
  assertUnique(input, "variant id", (variant) => variant.id);

  return {
    slug: input.slug,
    name: input.name,
    description: input.description,
    category: { slug: input.category.slug, name: input.category.name },
    optionNames: input.optionNames,
    variants: toVariants(input),
  };
}

function toVariants(input: ProductInput): Product["variants"] {
  const [first, ...rest] = input.variants.map(toVariant);
  if (!first) {
    throw new Error(`Product "${input.slug}" has no variants.`);
  }
  return [first, ...rest];
}

function toVariant(input: VariantInput): Variant {
  return {
    id: input.id,
    optionValues: input.optionValues,
    price: centavos(input.price),
    availability: input.availability,
  };
}

function assertOneValuePerOption(input: ProductInput): void {
  const expected = input.optionNames.length;
  if (input.variants.some((v) => v.optionValues.length !== expected)) {
    throw new Error(
      `Product "${input.slug}" needs ${expected} option values per variant.`,
    );
  }
}

function assertUnique(
  input: ProductInput,
  what: string,
  keyOf: (variant: VariantInput) => string,
): void {
  if (new Set(input.variants.map(keyOf)).size !== input.variants.length) {
    throw new Error(`Product "${input.slug}" repeats a ${what}.`);
  }
}
