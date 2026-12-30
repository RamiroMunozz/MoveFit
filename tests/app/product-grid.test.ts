import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProductGrid } from "@/app/_components/product-grid";
import { createProduct } from "@/domain/catalog/product";

describe("ProductGrid", () => {
  it("indica que no hay productos para mostrar", () => {
    const html = renderToStaticMarkup(
      createElement(ProductGrid, { products: [] }),
    );

    expect(html).toContain("No hay productos para mostrar");
  });

  it("muestra cada producto en lugar del mensaje de vacío", () => {
    const product = createProduct({
      slug: "cuerda",
      name: "Cuerda de prueba",
      description: "Solo para esta prueba.",
      category: { slug: "accesorios", name: "Accesorios" },
      subcategoria: null,
      marca: null,
      imagenes: [],
      optionNames: [],
      variants: [
        {
          id: "cuerda-unica",
          optionValues: [],
          price: 450000,
          availability: "out-of-stock",
        },
      ],
    });

    const html = renderToStaticMarkup(
      createElement(ProductGrid, { products: [product] }),
    );

    expect(html).toContain("Cuerda de prueba");
    expect(html).toContain("4.500,00");
    expect(html).toContain("Sin stock");
    expect(html).not.toContain("No hay productos para mostrar");
  });
});
