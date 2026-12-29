// Internal facts of a data source. Records are never passed to a component.
import {
  createProduct,
  type Category,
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
  readonly status: ProductStatus;
  readonly optionNames: OptionValues;
  readonly variants: readonly VariantRecord[];
}

/** Who a stored row belongs to. Only "store" rows are data to keep. */
export type DataOrigin = "store" | "sample" | "demo";

export interface CatalogSeed {
  readonly origin: DataOrigin;
  readonly categories: readonly Category[];
  readonly products: readonly ProductRecord[];
}

/**
 * The public view of a record, or null when visitors must not see it: it is not
 * published or has no active variant.
 */
export function publishProduct(
  record: ProductRecord,
  category: Category,
): Product | null {
  const active = record.variants.filter((variant) => variant.isActive);
  if (record.status !== "published" || active.length === 0) {
    return null;
  }

  return createProduct({
    slug: record.slug,
    name: record.name,
    description: record.description,
    category,
    optionNames: record.optionNames,
    variants: active.map((variant) => ({
      id: variant.id,
      optionValues: variant.optionValues,
      price: variant.priceCentavos,
      availability: variant.stock > 0 ? "available" : "out-of-stock",
    })),
  });
}
