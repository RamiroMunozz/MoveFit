import type { Product, Variant } from "./product";

export interface OptionChoice {
  readonly value: string;
  readonly selected: boolean;
  /** La variante a la que lleva este valor, o null si no se puede elegir. */
  readonly target: Variant | null;
  /** Ninguna variante a la que aún puede llevar este valor tiene stock. */
  readonly soldOut: boolean;
}

export interface OptionGroup {
  readonly name: string;
  readonly choices: readonly OptionChoice[];
}

/**
 * La variante pedida, o la inicial si el id falta o es desconocido: la primera
 * disponible, o la primera activa si ninguna lo está.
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

/** Cero, uno o dos grupos; cada valor aparece una vez, en orden de variante. */
export function optionGroups(
  product: Product,
  selected: Variant,
): readonly OptionGroup[] {
  return product.optionNames.map((name, option) => ({
    name,
    choices: valuesOf(product, option).map((value) => {
      const candidates = candidatesOf(product, selected, option, value);

      return {
        value,
        selected: selected.optionValues[option] === value,
        target: targetOf(candidates, selected),
        soldOut: candidates.every(
          (variant) => variant.availability === "out-of-stock",
        ),
      };
    }),
  }));
}

function valuesOf(product: Product, option: number): readonly string[] {
  // createProduct garantiza un valor por opción en cada variante.
  return [
    ...new Set(
      product.variants.map((variant) => variant.optionValues[option] as string),
    ),
  ];
}

/**
 * Las variantes a las que puede llevar un valor. Un primer valor combina con
 * cualquier segundo; un segundo solo combina con el primero seleccionado.
 */
function candidatesOf(
  product: Product,
  selected: Variant,
  option: number,
  value: string,
): readonly Variant[] {
  return product.variants.filter(
    (variant) =>
      variant.optionValues[option] === value &&
      (option === 0 || variant.optionValues[0] === selected.optionValues[0]),
  );
}

/** Conserva el segundo valor si esa combinación existe, aun sin stock. */
function targetOf(
  candidates: readonly Variant[],
  selected: Variant,
): Variant | null {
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
