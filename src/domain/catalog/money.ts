declare const centavosBrand: unique symbol;

/** A whole, non-negative amount of ARS centavos within the safe integer range. */
export type Centavos = number & { readonly [centavosBrand]: true };

export function centavos(value: number): Centavos {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(
      `Expected a whole, non-negative number of centavos, got ${value}.`,
    );
  }
  return value as Centavos;
}

const arsFormat = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// An exact decimal string: dividing by 100 would round very large amounts.
function toDecimal(amount: Centavos): `${number}` {
  const digits = String(amount).padStart(3, "0");
  return `${digits.slice(0, -2)}.${digits.slice(-2)}` as `${number}`;
}

/** Argentine peso format, with non-breaking spaces: "$\u00a012.500,50". */
export function formatArs(amount: Centavos): string {
  return arsFormat.format(toDecimal(amount)).replace(/\s/g, "\u00a0");
}
