import { describe, expect, it } from "vitest";
import {
  faltantesParaPublicar,
  preciosDistintos,
  tieneOpciones,
  validarProducto,
  type FichaProducto,
  type ProductoIngresado,
  type VarianteFicha,
} from "@/domain/catalog/edicion";
import { centavos } from "@/domain/catalog/money";

const COMPLETO: ProductoIngresado = {
  nombre: "Remera deportiva",
  descripcion: "Tela liviana.",
  categoriaId: "cat-1",
  subcategoriaId: "sub-1",
  marcaId: "marca-1",
  precio: "15.000",
  costo: "9000",
  stock: "4",
};

function datos(cambios: Partial<ProductoIngresado> = {}) {
  return validarProducto({ ...COMPLETO, ...cambios });
}

describe("validarProducto", () => {
  it("convierte lo ingresado en los datos a guardar", () => {
    expect(
      datos({ nombre: "  Remera deportiva  ", descripcion: " Tela liviana. " }),
    ).toEqual({
      ok: true,
      valor: {
        nombre: "Remera deportiva",
        descripcion: "Tela liviana.",
        categoriaId: "cat-1",
        subcategoriaId: "sub-1",
        marcaId: "marca-1",
        precio: 1_500_000,
        costo: 900_000,
        stock: 4,
      },
    });
  });

  it("admite un borrador con solo nombre y categoría", () => {
    expect(
      datos({
        descripcion: "",
        subcategoriaId: null,
        marcaId: null,
        precio: "",
        costo: "",
        stock: "",
      }),
    ).toEqual({
      ok: true,
      valor: {
        nombre: "Remera deportiva",
        descripcion: "",
        categoriaId: "cat-1",
        subcategoriaId: null,
        marcaId: null,
        precio: null,
        costo: null,
        stock: 0,
      },
    });
  });

  it("distingue un precio y un costo en cero de los no cargados", () => {
    expect(datos({ precio: "0", costo: "0" })).toMatchObject({
      ok: true,
      valor: { precio: 0, costo: 0 },
    });
  });

  it.each(["-100", "99,50", "gratis"])(
    "rechaza el precio %j indicando el campo",
    (precio) => {
      expect(datos({ precio })).toEqual({
        ok: false,
        error: {
          precio: "Escriba el precio en pesos enteros, sin signos ni decimales.",
        },
      });
    },
  );

  it("rechaza un costo mal escrito indicando el campo", () => {
    expect(datos({ costo: "12.50" })).toEqual({
      ok: false,
      error: {
        costo: "Escriba el costo en pesos enteros, sin signos ni decimales.",
      },
    });
  });

  it.each(["-1", "1,5", "muchos", "1000001"])("rechaza el stock %j", (stock) => {
    expect(datos({ stock })).toEqual({
      ok: false,
      error: { stock: "El stock debe ser un número entero entre 0 y 1.000.000." },
    });
  });

  it("admite el stock máximo", () => {
    expect(datos({ stock: "1000000" })).toMatchObject({
      ok: true,
      valor: { stock: 1_000_000 },
    });
  });

  it("informa a la vez todos los campos que fallan", () => {
    expect(
      datos({ nombre: "   ", categoriaId: null, precio: "x", stock: "-2" }),
    ).toEqual({
      ok: false,
      error: {
        nombre: "Escriba el nombre del producto.",
        categoriaId: "Elija una categoría.",
        precio: "Escriba el precio en pesos enteros, sin signos ni decimales.",
        stock: "El stock debe ser un número entero entre 0 y 1.000.000.",
      },
    });
  });

  describe("con precios distintos ya guardados", () => {
    it("no los unifica sin que se ingrese el precio", () => {
      expect(
        validarProducto(
          { ...COMPLETO, precio: "" },
          { preciosDistintos: true },
        ),
      ).toEqual({
        ok: false,
        error: {
          precio:
            "Las variantes tienen precios distintos: ingrese el precio que tendrán todas.",
        },
      });
    });

    it("acepta el precio ingresado", () => {
      expect(
        validarProducto(COMPLETO, { preciosDistintos: true }),
      ).toMatchObject({ ok: true, valor: { precio: 1_500_000 } });
    });
  });
});

function variante(cambios: Partial<VarianteFicha> = {}): VarianteFicha {
  return {
    id: "var-1",
    valores: [],
    precio: centavos(1_500_000),
    stock: 4,
    activa: true,
    ...cambios,
  };
}

function ficha(cambios: Partial<FichaProducto> = {}): FichaProducto {
  return {
    id: "prod-1",
    slug: "remera-deportiva",
    version: 1,
    estado: "draft",
    nombre: "Remera deportiva",
    descripcion: "Tela liviana.",
    categoriaId: "cat-1",
    subcategoriaId: null,
    marcaId: null,
    costo: null,
    variantes: [variante()],
    ...cambios,
  };
}

describe("faltantesParaPublicar", () => {
  it("no falta nada en un producto completo, aunque no tenga costo ni stock", () => {
    expect(
      faltantesParaPublicar(ficha({ variantes: [variante({ stock: 0 })] })),
    ).toEqual([]);
  });

  it("acepta un precio de cero pesos", () => {
    expect(
      faltantesParaPublicar(
        ficha({ variantes: [variante({ precio: centavos(0) })] }),
      ),
    ).toEqual([]);
  });

  it("indica que falta el precio de un borrador sin precio", () => {
    expect(
      faltantesParaPublicar(
        ficha({ variantes: [variante({ precio: null })] }),
      ),
    ).toEqual(["precio"]);
  });

  it("enumera todo lo que falta", () => {
    expect(
      faltantesParaPublicar(
        ficha({
          nombre: " ",
          descripcion: "  \n",
          categoriaId: null,
          variantes: [variante({ precio: null })],
        }),
      ),
    ).toEqual(["nombre", "descripcion", "categoria", "precio"]);
  });

  it.each([
    ["sin variantes", []],
    ["con todas desactivadas", [variante({ activa: false })]],
  ])("exige una variante activa en un producto %s", (_caso, variantes) => {
    expect(faltantesParaPublicar(ficha({ variantes }))).toEqual(["variante"]);
  });

  it("no exige precio en las variantes desactivadas", () => {
    expect(
      faltantesParaPublicar(
        ficha({
          variantes: [
            variante(),
            variante({ id: "var-2", precio: null, activa: false }),
          ],
        }),
      ),
    ).toEqual([]);
  });
});

describe("preciosDistintos", () => {
  it("es falso cuando todas las variantes comparten el precio", () => {
    expect(preciosDistintos([variante(), variante({ id: "var-2" })])).toBe(
      false,
    );
  });

  it.each([centavos(2_000_000), null])(
    "es verdadero cuando otra variante tiene el precio %j",
    (precio) => {
      expect(
        preciosDistintos([variante(), variante({ id: "var-2", precio })]),
      ).toBe(true);
    },
  );

  it("ignora las variantes desactivadas", () => {
    expect(
      preciosDistintos([
        variante(),
        variante({ id: "var-2", precio: centavos(1), activa: false }),
      ]),
    ).toBe(false);
  });
});

describe("tieneOpciones", () => {
  it("es verdadero cuando alguna variante tiene valores de opción", () => {
    expect(
      tieneOpciones([
        variante({ activa: false, valores: ["S"] }),
        variante({ id: "var-2", valores: ["M"] }),
      ]),
    ).toBe(true);
  });

  it.each([
    ["una variante sin valores", [variante()]],
    ["ninguna variante", []],
  ])("es falso con %s", (_caso, variantes) => {
    expect(tieneOpciones(variantes)).toBe(false);
  });
});
