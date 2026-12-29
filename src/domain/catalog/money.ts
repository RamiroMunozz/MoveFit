declare const centavosBrand: unique symbol;

/** Importe entero y no negativo en centavos de ARS, dentro del rango seguro. */
export type Centavos = number & { readonly [centavosBrand]: true };

export function centavos(value: number): Centavos {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(
      `Se esperaba un número entero y no negativo de centavos; se recibió ${value}.`,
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

// Cadena decimal exacta: dividir por 100 redondearía importes muy grandes.
function toDecimal(amount: Centavos): `${number}` {
  const digits = String(amount).padStart(3, "0");
  return `${digits.slice(0, -2)}.${digits.slice(-2)}` as `${number}`;
}

/** Formato de peso argentino, con espacios de no separación: "$\u00a012.500,50". */
export function formatArs(amount: Centavos): string {
  return arsFormat.format(toDecimal(amount)).replace(/\s/g, "\u00a0");
}
