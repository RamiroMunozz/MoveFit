import { describe, expect, it } from "vitest";
import { filtrarPorNombre } from "@/domain/catalog/busqueda";

const PRODUCTOS = [
  { nombre: "Botella térmica" },
  { nombre: "Remera Ágil (mujer)" },
  { nombre: "Proteína 100% 2lb" },
  { nombre: "Shaker  doble" },
];

const nombres = (consulta: string) =>
  filtrarPorNombre(PRODUCTOS, consulta).map(({ nombre }) => nombre);

describe("filtrarPorNombre", () => {
  it.each([
    ["una parte del nombre", "tell", ["Botella térmica"]],
    ["mayúsculas", "BOTELLA", ["Botella térmica"]],
    ["acentos que faltan", "termica", ["Botella térmica"]],
    ["acentos que sobran", "bótella", ["Botella térmica"]],
    ["mayúsculas acentuadas", "agil", ["Remera Ágil (mujer)"]],
    ["espacios de más", "  shaker   doble ", ["Shaker  doble"]],
  ])("ignora o admite %s", (_caso, consulta, esperados) => {
    expect(nombres(consulta)).toEqual(esperados);
  });

  it("conserva el orden de la lista", () => {
    expect(nombres("e")).toEqual(PRODUCTOS.map(({ nombre }) => nombre));
    expect(nombres("er")).toEqual([
      "Botella térmica",
      "Remera Ágil (mujer)",
      "Shaker  doble",
    ]);
  });

  it.each(["", "   "])("con %j devuelve todos", (consulta) => {
    expect(nombres(consulta)).toHaveLength(PRODUCTOS.length);
  });

  // La consulta es un valor: ningún carácter es un comodín ni una expresión.
  it.each([
    ["(mujer)", ["Remera Ágil (mujer)"]],
    ["100%", ["Proteína 100% 2lb"]],
    [".*", []],
    ["%", ["Proteína 100% 2lb"]],
    ["_", []],
    ["[", []],
  ])("busca %j tal como está escrito", (consulta, esperados) => {
    expect(nombres(consulta)).toEqual(esperados);
  });
});
