import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createInMemoryCatalog } from "@/adapters/in-memory/catalog";
import { CategoryNav } from "@/app/_components/category-nav";
import { ProductGrid } from "@/app/_components/product-grid";

// Los datos de muestra llenan cada categoría: este estado necesita su propio seed.
const catalog = createInMemoryCatalog({
  origin: "sample",
  categories: [
    { slug: "con-productos", name: "Con productos", subcategorias: [] },
    { slug: "sin-publicados", name: "Sin publicados", subcategorias: [] },
  ],
  products: [
    {
      slug: "borrador",
      name: "Borrador de prueba",
      description: "Solo para esta prueba.",
      categorySlug: "sin-publicados",
      slugSubcategoria: null,
      marca: null,
      imagenes: [],
      status: "draft",
      optionNames: [],
      variants: [
        {
          id: "borrador-unico",
          optionValues: [],
          priceCentavos: 100000,
          stock: 1,
          isActive: true,
        },
      ],
    },
  ],
});

describe("una categoría sin productos publicados", () => {
  it("sigue apareciendo como categoría, sin productos", async () => {
    const categories = await catalog.listCategories();

    expect(categories.map((category) => category.slug)).toContain(
      "sin-publicados",
    );
    expect(
      await catalog.listProducts({ categorySlug: "sin-publicados" }),
    ).toEqual([]);
  });

  it("muestra el mensaje de vacío y mantiene los enlaces de navegación", async () => {
    const products = await catalog.listProducts({
      categorySlug: "sin-publicados",
    });
    const categories = await catalog.listCategories();

    const grid = renderToStaticMarkup(
      createElement(ProductGrid, { products }),
    );
    const nav = renderToStaticMarkup(
      createElement(CategoryNav, {
        categories,
        currentSlug: "sin-publicados",
      }),
    );

    expect(grid).toContain("No hay productos para mostrar");
    expect(nav).toContain('href="/productos"');
    expect(nav).toContain('href="/categorias/con-productos"');
    expect(nav).toContain('href="/categorias/sin-publicados"');
  });
});
