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
  marca: { nombre: string } | null;
  variants: VariantRow[];
}

// Se nombran las columnas: la base deniega el resto, así que "*" fallaría.
const PRODUCT_COLUMNS =
  "slug, name, description, option_names, " +
  "category:categories!inner(slug, name), " +
  "marca:marcas(nombre), " +
  "variants(id, option_values, price_centavos, in_stock)";

export interface SupabaseCatalogOptions {
  readonly onInvalidProduct?: (slug: string, error: unknown) => void;
}

function logInvalidProduct(slug: string, error: unknown): void {
  console.error(`El producto "${slug}" tiene datos no válidos.`, error);
}

// El cliente devuelve los errores en vez de lanzarlos, y un fallo nunca debe
// parecer un catálogo vacío.
function unwrap<T>({
  data,
  error,
}: {
  data: unknown;
  error: { message: string } | null;
}): T {
  if (error) {
    throw new Error(`No se pudo leer el catálogo: ${error.message}`, {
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
    marca: row.marca?.nombre ?? null,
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
  // La seguridad por filas ya oculta todo lo que los visitantes no deben ver.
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
      // Una fila defectuosa no debe cerrar la tienda.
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
