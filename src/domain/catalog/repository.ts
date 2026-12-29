import type { Category, Product } from "./product";

/**
 * Read access to the public catalog. Results hold only published products and
 * active variants, in display order. Infrastructure failures reject.
 */
export interface CatalogRepository {
  listCategories(): Promise<readonly Category[]>;
  /** An unknown category has no products. */
  listProducts(filter?: {
    readonly categorySlug?: string;
  }): Promise<readonly Product[]>;
  /** Null for an unknown or hidden product, without saying which. */
  getProductBySlug(slug: string): Promise<Product | null>;
}
