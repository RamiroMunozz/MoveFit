import type { CategoriaPrincipal, Product } from "./product";

/**
 * Acceso de lectura al catálogo público. Solo devuelve productos publicados y
 * variantes activas, en orden de visualización. Los fallos de infraestructura
 * rechazan la promesa.
 */
export interface CatalogRepository {
  listCategories(): Promise<readonly CategoriaPrincipal[]>;
  /**
   * Una categoría incluye los productos de sus subcategorías. Una categoría o
   * subcategoría desconocida no tiene productos.
   */
  listProducts(filter?: {
    readonly categorySlug: string;
    readonly slugSubcategoria?: string;
  }): Promise<readonly Product[]>;
  /** Null para un producto desconocido u oculto, sin indicar cuál. */
  getProductBySlug(slug: string): Promise<Product | null>;
  /** Verdadero cuando algún producto visible es de demostración. */
  esDemo(): Promise<boolean>;
}

/** Lectura de las imágenes que los visitantes pueden ver. */
export interface AlmacenImagenes {
  /** Null cuando la imagen no está almacenada o no es visible. */
  leer(
    ruta: string,
  ): Promise<{ contenido: Blob; tipoContenido: string } | null>;
}
