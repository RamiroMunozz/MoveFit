import { describe, expect, it } from "vitest";
import {
  productoDeCategoria,
  productosDePortada,
} from "@/app/_components/portada";
import { createProduct, type Product } from "@/domain/catalog/product";

function producto(slug: string, categoria: string, fotos = 1): Product {
  return createProduct({
    slug,
    name: slug,
    description: "Solo para esta prueba.",
    category: { slug: categoria, name: categoria },
    subcategoria: null,
    marca: null,
    imagenes: Array.from({ length: fotos }, (_, indice) => ({
      ruta: `sample/${slug}-${indice}.png`,
      textoAlternativo: null,
    })),
    optionNames: [],
    variants: [
      { id: slug, optionValues: [], price: 100, availability: "available" },
    ],
  });
}

const slugs = (productos: readonly Product[]) => productos.map((p) => p.slug);

describe("productosDePortada", () => {
  it("toma primero uno por categoría, en el orden del catálogo", () => {
    const catalogo = [
      producto("a1", "a"),
      producto("a2", "a"),
      producto("b1", "b"),
      producto("c1", "c"),
    ];

    expect(slugs(productosDePortada(catalogo))).toEqual(["a1", "b1", "c1"]);
  });

  it("completa con otros cuando faltan categorías, hasta tres", () => {
    const catalogo = [
      producto("a1", "a"),
      producto("a2", "a"),
      producto("b1", "b"),
      producto("a3", "a"),
    ];

    expect(slugs(productosDePortada(catalogo))).toEqual(["a1", "b1", "a2"]);
  });

  it("descarta los productos sin foto", () => {
    const catalogo = [producto("a1", "a", 0), producto("b1", "b")];

    expect(slugs(productosDePortada(catalogo))).toEqual(["b1"]);
  });

  it("no toma ninguno de un catálogo vacío", () => {
    expect(productosDePortada([])).toEqual([]);
  });
});

describe("productoDeCategoria", () => {
  const catalogo = [producto("a1", "a", 0), producto("a2", "a")];

  it("toma el primero de la categoría que tiene foto", () => {
    expect(productoDeCategoria(catalogo, "a")?.slug).toBe("a2");
  });

  it("no toma ninguno cuando la categoría no tiene fotos", () => {
    expect(productoDeCategoria(catalogo, "b")).toBeUndefined();
  });
});
