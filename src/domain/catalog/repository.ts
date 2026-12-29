import type { Category, Product } from "./product";

/**
 * Acceso de lectura al catálogo público. Solo devuelve productos publicados y
 * variantes activas, en orden de visualización. Los fallos de infraestructura
 * rechazan la promesa.
 */
export interface CatalogRepository {
  listCategories(): Promise<readonly Category[]>;
  /** Una categoría desconocida no tiene productos. */
  listProducts(filter?: {
    readonly categorySlug?: string;
  }): Promise<readonly Product[]>;
  /** Null para un producto desconocido u oculto, sin indicar cuál. */
  getProductBySlug(slug: string): Promise<Product | null>;
}
