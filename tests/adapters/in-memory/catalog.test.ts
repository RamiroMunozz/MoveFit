import { describe, expect, it } from "vitest";
import { createInMemoryCatalog } from "@/adapters/in-memory/catalog";
import { describeCatalogRepository } from "../../contract/catalog-repository.contract";

describeCatalogRepository("in-memory", async (seed) =>
  createInMemoryCatalog(seed),
);

describe("createInMemoryCatalog", () => {
  // Guard: bad data must fail when the adapter is created, not on a later read.
  it("rejects a product whose category does not exist", () => {
    const seed = {
      origin: "sample",
      categories: [],
      products: [
        {
          slug: "orphan",
          name: "Orphan",
          description: "No category.",
          categorySlug: "missing",
          status: "published",
          optionNames: [],
          variants: [],
        },
      ],
    } as const;

    expect(() => createInMemoryCatalog(seed)).toThrow("unknown category");
  });
});
