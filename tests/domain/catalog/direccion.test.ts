import { describe, expect, it } from "vitest";
import { slugDesde } from "@/domain/catalog/direccion";

// El mismo formato que exige la base para los slugs.
const FORMATO = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe("slugDesde", () => {
  it.each([
    ["Remera deportiva", "remera-deportiva"],
    ["Proteína Whey 1 kg", "proteina-whey-1-kg"],
    ["Ñandú Pingüino", "nandu-pinguino"],
    ["  Short -- de   entrenamiento!  ", "short-de-entrenamiento"],
    ["Creatina (300g) + Shaker", "creatina-300g-shaker"],
  ])("convierte %j en %j", (nombre, esperado) => {
    const slug = slugDesde(nombre);

    expect(slug).toBe(esperado);
    expect(slug).toMatch(FORMATO);
  });

  it.each(["", "   ", "¡¿!?", "---", "💪"])(
    'usa "producto" cuando %j no tiene caracteres útiles',
    (nombre) => {
      expect(slugDesde(nombre)).toBe("producto");
    },
  );

  it("usa el respaldo indicado para una categoría sin caracteres útiles", () => {
    expect(slugDesde("***", "categoria")).toBe("categoria");
    expect(slugDesde("Calzado", "categoria")).toBe("calzado");
  });
});
