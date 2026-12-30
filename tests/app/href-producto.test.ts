import { describe, expect, it } from "vitest";
import { hrefProducto, imagenElegida } from "@/app/_components/href-producto";

describe("hrefProducto", () => {
  it.each([
    [{}, "/productos/remera"],
    [{ variante: "a b" }, "/productos/remera?variante=a+b"],
    [{ imagen: 2 }, "/productos/remera?imagen=2"],
    [{ variante: "v1", imagen: 3 }, "/productos/remera?variante=v1&imagen=3"],
  ])("enlaza %o", (seleccion, href) => {
    expect(hrefProducto("remera", seleccion)).toBe(href);
  });
});

describe("imagenElegida", () => {
  it.each([
    ["1", 1],
    ["3", 3],
  ])("acepta %s", (valor, posicion) => {
    expect(imagenElegida(valor, 3)).toBe(posicion);
  });

  it.each([undefined, "", "0", "4", "-1", "2.5", "02", "abc", ["2", "3"]])(
    "ignora %o",
    (valor) => {
      expect(imagenElegida(valor, 3)).toBeUndefined();
    },
  );
});
