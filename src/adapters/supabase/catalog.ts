import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createProduct,
  type Category,
  type OptionValues,
  type Product,
} from "@/domain/catalog/product";
import type { CatalogRepository } from "@/domain/catalog/repository";

interface VariantRow {
  id: string;
  option_values: string[];
  price_centavos: number;
  in_stock: boolean;
}

interface ProductRow {
  slug: string;
  name: string;
  description: string;
  option_names: string[];
  category: Category;
  variants: VariantRow[];
}

// Columns are named: the database denies the rest, so "*" would fail.
const PRODUCT_COLUMNS =
  "slug, name, description, option_names, " +
  "category:categories!inner(slug, name), " +
  "variants(id, option_values, price_centavos, in_stock)";

export interface SupabaseCatalogOptions {
  readonly onInvalidProduct?: (slug: string, error: unknown) => void;
}

function logInvalidProduct(slug: string, error: unknown): void {
  console.error(`Product "${slug}" has invalid data.`, error);
}

// The client returns errors instead of throwing, and a failure must never look
// like an empty catalog.
function unwrap<T>({
  data,
  error,
}: {
  data: unknown;
  error: { message: string } | null;
}): T {
  if (error) {
    throw new Error(`Reading the catalog failed: ${error.message}`, {
      cause: error,
    });
  }
  return data as T;
}

function toProduct(row: ProductRow): Product {
  return createProduct({
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    optionNames: row.option_names as unknown as OptionValues,
    variants: row.variants.map((variant) => ({
      id: variant.id,
      optionValues: variant.option_values as unknown as OptionValues,
      price: variant.price_centavos,
      availability: variant.in_stock ? "available" : "out-of-stock",
    })),
  });
}

export function createSupabaseCatalog(
  client: SupabaseClient,
  { onInvalidProduct = logInvalidProduct }: SupabaseCatalogOptions = {},
): CatalogRepository {
  const variantOrder = { referencedTable: "variants" };
  // Row-level security already hides everything visitors must not see.
  const products = () =>
    client
      .from("products")
      .select(PRODUCT_COLUMNS)
      .order("position")
      .order("id")
      .order("position", variantOrder)
      .order("id", variantOrder);

  return {
    async listCategories() {
      return unwrap<Category[]>(
        await client
          .from("categories")
          .select("slug, name")
          .order("position")
          .order("id"),
      );
    },
    async listProducts({ categorySlug } = {}) {
      const query = products();
      const rows = unwrap<ProductRow[]>(
        await (categorySlug === undefined
          ? query
          : query.eq("category.slug", categorySlug)),
      );
      // One bad row must not close the shop.
      return rows.flatMap((row) => {
        try {
          return [toProduct(row)];
        } catch (error) {
          onInvalidProduct(row.slug, error);
          return [];
        }
      });
    },
    async getProductBySlug(slug) {
      const rows = unwrap<ProductRow[]>(await products().eq("slug", slug));
      return rows[0] ? toProduct(rows[0]) : null;
    },
  };
}
