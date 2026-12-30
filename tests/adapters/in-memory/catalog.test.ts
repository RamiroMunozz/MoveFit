import { describe, expect, it } from "vitest";
import { createInMemoryCatalog } from "@/adapters/in-memory/catalog";
import { describeCatalogRepository } from "../../contract/catalog-repository.contract";

describeCatalogRepository("in-memory", async (seed) =>
  createInMemoryCatalog(seed),
);

describe("createInMemoryCatalog", () => {
  // Guarda: los datos malos deben fallar al crear el adaptador, no al leer.
  it("rechaza un producto cuya categoría no existe", () => {
    const seed = {
      origin: "sample",
      categories: [],
      products: [
        {
          slug: "orphan",
          name: "Orphan",
          description: "No category.",
          categorySlug: "missing",
          slugSubcategoria: null,
          marca: null,
          imagenes: [],
          status: "published",
          optionNames: [],
          variants: [],
        },
      ],
    } as const;

    expect(() => createInMemoryCatalog(seed)).toThrow("categoría desconocida");
  });

  it("rechaza un producto cuya subcategoría no es de su categoría", () => {
    const seed = {
      origin: "sample",
      categories: [{ slug: "shoes", name: "Shoes", subcategorias: [] }],
      products: [
        {
          slug: "orphan",
          name: "Orphan",
          description: "No subcategory.",
          categorySlug: "shoes",
          slugSubcategoria: "missing",
          marca: null,
          imagenes: [],
          status: "published",
          optionNames: [],
          variants: [],
        },
      ],
    } as const;

    expect(() => createInMemoryCatalog(seed)).toThrow(
      "subcategoría desconocida",
    );
  });
});
