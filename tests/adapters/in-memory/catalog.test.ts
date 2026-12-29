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
          marca: null,
          status: "published",
          optionNames: [],
          variants: [],
        },
      ],
    } as const;

    expect(() => createInMemoryCatalog(seed)).toThrow("categoría desconocida");
  });
});
