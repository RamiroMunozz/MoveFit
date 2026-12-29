import { describe, expect, it } from "vitest";
import { centavos, formatArs } from "@/domain/catalog/money";

describe("centavos", () => {
  it.each([0, 1250050, Number.MAX_SAFE_INTEGER])(
    "acepta el importe entero no negativo %s",
    (value) => {
      expect(centavos(value)).toBe(value);
    },
  );

  it.each([
    ["negativo", -1],
    ["fraccionario", 100.5],
    ["entero no seguro", Number.MAX_SAFE_INTEGER + 1],
    ["no numérico", Number.NaN],
  ])("rechaza un importe %s", (_case, value) => {
    expect(() => centavos(value)).toThrow(RangeError);
  });
});

describe("formatArs", () => {
  it.each([
    [1250050, "$\u00a012.500,50"],
    [800000, "$\u00a08.000,00"],
    [5, "$\u00a00,05"],
    [123456789012, "$\u00a01.234.567.890,12"],
    [Number.MAX_SAFE_INTEGER, "$\u00a090.071.992.547.409,91"],
  ])("formatea %s centavos como pesos argentinos", (amount, expected) => {
    expect(formatArs(centavos(amount))).toBe(expected);
  });
});
