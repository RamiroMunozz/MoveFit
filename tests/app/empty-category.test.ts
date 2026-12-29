import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createInMemoryCatalog } from "@/adapters/in-memory/catalog";
import { CategoryNav } from "@/app/_components/category-nav";
import { ProductGrid } from "@/app/_components/product-grid";

// The sample data fills every category, so this state needs its own seed.
const catalog = createInMemoryCatalog({
  origin: "sample",
  categories: [
    { slug: "con-productos", name: "Con productos" },
    { slug: "sin-publicados", name: "Sin publicados" },
  ],
  products: [
    {
      slug: "borrador",
      name: "Borrador de prueba",
      description: "Solo para esta prueba.",
      categorySlug: "sin-publicados",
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

describe("a category without published products", () => {
  it("is still a listed category with no products", async () => {
    const categories = await catalog.listCategories();

    expect(categories.map((category) => category.slug)).toContain(
      "sin-publicados",
    );
    expect(
      await catalog.listProducts({ categorySlug: "sin-publicados" }),
    ).toEqual([]);
  });

  it("shows the empty message and keeps the navigation links", async () => {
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
