import { describe, expect, it } from "vitest";
import { centavos } from "@/domain/catalog/money";
import { escribirPesos, leerPesos } from "@/domain/catalog/pesos";

describe("leerPesos", () => {
  it.each([
    ["12500", 1_250_000],
    ["12.500", 1_250_000],
    ["1.234.567", 123_456_700],
    ["999", 99_900],
    ["0", 0],
    ["  15000  ", 1_500_000],
  ])("lee %j como pesos enteros y devuelve centavos", (texto, esperado) => {
    expect(leerPesos(texto)).toBe(esperado);
  });

  it.each([
    ["vacío", ""],
    ["solo espacios", "   "],
    ["con signo negativo", "-500"],
    ["con signo positivo", "+500"],
    ["con decimales tras una coma", "12,50"],
    ["con decimales tras un punto", "12.50"],
    ["con decimales tras el separador de miles", "12.500,00"],
    ["con comas como separador de miles", "12,500"],
    ["con grupos de miles mal formados", "1.2.3"],
    ["con un grupo inicial en cero", "0.500"],
    ["con el signo de pesos", "$ 500"],
    ["con espacios intermedios", "12 500"],
    ["con letras", "doce mil"],
    ["en notación exponencial", "1e5"],
    ["que excede el rango seguro en centavos", "90.071.992.547.410"],
  ])("rechaza un texto %s", (_caso, texto) => {
    expect(leerPesos(texto)).toBeNull();
  });
});

describe("escribirPesos", () => {
  it.each([
    [1_500_000, "15000"],
    [0, "0"],
  ])("escribe %i centavos como se cargan en el formulario", (monto, texto) => {
    expect(escribirPesos(centavos(monto))).toBe(texto);
    expect(leerPesos(texto)).toBe(monto);
  });

  it("deja el campo vacío cuando no hay importe", () => {
    expect(escribirPesos(null)).toBe("");
  });

  // Solo posible en datos agregados a mano: se muestra y se pide corregirlo.
  it("no oculta los centavos de un importe que no es entero en pesos", () => {
    expect(escribirPesos(centavos(1999))).toBe("19,99");
  });
});
