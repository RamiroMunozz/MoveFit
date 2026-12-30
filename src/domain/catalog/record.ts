// Datos internos de una fuente. Los registros nunca se pasan a un componente.
import {
  createProduct,
  type CategoriaPrincipal,
  type ImagenProducto,
  type OptionValues,
  type Product,
} from "./product";

export type ProductStatus = "draft" | "published" | "archived";

export interface VariantRecord {
  readonly id: string;
  readonly optionValues: OptionValues;
  readonly priceCentavos: number;
  readonly stock: number;
  readonly isActive: boolean;
}

export interface ProductRecord {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly categorySlug: string;
  /** Una subcategoría de la categoría anterior, o null. */
  readonly slugSubcategoria: string | null;
  /** El nombre de la marca, o null. */
  readonly marca: string | null;
  readonly status: ProductStatus;
  readonly optionNames: OptionValues;
  /** En orden de visualización. */
  readonly imagenes: readonly ImagenProducto[];
  readonly variants: readonly VariantRecord[];
}

/** A quién pertenece una fila. Solo las "store" son datos a conservar. */
export type DataOrigin = "store" | "sample" | "demo";

export interface CatalogSeed {
  readonly origin: DataOrigin;
  readonly categories: readonly CategoriaPrincipal[];
  readonly products: readonly ProductRecord[];
}

/**
 * La vista pública de un registro, o null si los visitantes no deben verlo: no
 * está publicado o no tiene variantes activas.
 */
export function publishProduct(
  record: ProductRecord,
  category: CategoriaPrincipal,
): Product | null {
  // Se verifica aunque el registro no sea visible: es un dato mal formado.
  const subcategoria =
    record.slugSubcategoria === null
      ? null
      : category.subcategorias.find((c) => c.slug === record.slugSubcategoria);
  if (subcategoria === undefined) {
    throw new Error(
      `El producto "${record.slug}" tiene una subcategoría desconocida.`,
    );
  }

  const active = record.variants.filter((variant) => variant.isActive);
  if (record.status !== "published" || active.length === 0) {
    return null;
  }

  return createProduct({
    slug: record.slug,
    name: record.name,
    description: record.description,
    category,
    subcategoria,
    marca: record.marca,
    optionNames: record.optionNames,
    imagenes: record.imagenes,
    variants: active.map((variant) => ({
      id: variant.id,
      optionValues: variant.optionValues,
      price: variant.priceCentavos,
      availability: variant.stock > 0 ? "available" : "out-of-stock",
    })),
  });
}
