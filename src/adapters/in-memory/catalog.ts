import type { Product } from "@/domain/catalog/product";
import {
  publishProduct,
  type CatalogSeed,
  type ProductRecord,
} from "@/domain/catalog/record";
import type { CatalogRepository } from "@/domain/catalog/repository";

export function createInMemoryCatalog(seed: CatalogSeed): CatalogRepository {
  // Se proyectan una vez: los datos no válidos fallan aquí y nunca se muestran.
  const products = seed.products
    .map((record) => toPublicProduct(record, seed))
    .filter((product) => product !== null);

  return {
    async listCategories() {
      return seed.categories;
    },
    async listProducts(filter) {
      if (filter === undefined) return products;
      const { categorySlug, slugSubcategoria } = filter;
      return products.filter(
        (p) =>
          p.category.slug === categorySlug &&
          (slugSubcategoria === undefined ||
            p.subcategoria?.slug === slugSubcategoria),
      );
    },
    async getProductBySlug(slug) {
      return products.find((p) => p.slug === slug) ?? null;
    },
    async origenDelAviso() {
      if (products.length === 0 || seed.origin === "store") return null;
      return seed.origin;
    },
  };
}

function toPublicProduct(
  record: ProductRecord,
  seed: CatalogSeed,
): Product | null {
  const category = seed.categories.find((c) => c.slug === record.categorySlug);
  if (!category) {
    throw new Error(`El producto "${record.slug}" tiene una categoría desconocida.`);
  }
  return publishProduct(record, category);
}
