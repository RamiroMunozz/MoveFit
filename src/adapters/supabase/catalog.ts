import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createProduct,
  type CategoriaPrincipal,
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

interface ImagenRow {
  ruta: string;
  texto_alternativo: string | null;
}

interface ProductRow {
  slug: string;
  name: string;
  description: string;
  option_names: string[];
  category: Category;
  subcategoria: Category | null;
  marca: { nombre: string } | null;
  imagenes: ImagenRow[];
  variants: VariantRow[];
}

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  padre_id: string | null;
}

// Se nombran las columnas: la base deniega el resto, así que "*" fallaría. Hay
// dos claves foráneas hacia categories, así que cada una se nombra.
function productColumns(porSubcategoria: boolean): string {
  // Sin "inner", filtrar por la subcategoría solo la anularía en cada fila.
  const inner = porSubcategoria ? "!inner" : "";
  return (
    "slug, name, description, option_names, " +
    "category:categories!products_categoria_principal!inner(slug, name), " +
    `subcategoria:categories!products_subcategoria${inner}(slug, name), ` +
    "marca:marcas(nombre), " +
    "imagenes:imagenes_producto(ruta, texto_alternativo), " +
    "variants(id, option_values, price_centavos, in_stock)"
  );
}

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
    subcategoria: row.subcategoria,
    marca: row.marca?.nombre ?? null,
    optionNames: row.option_names as unknown as OptionValues,
    imagenes: row.imagenes.map((imagen) => ({
      ruta: imagen.ruta,
      textoAlternativo: imagen.texto_alternativo,
    })),
    variants: row.variants.map((variant) => ({
      id: variant.id,
      optionValues: variant.option_values as unknown as OptionValues,
      price: variant.price_centavos,
      availability: variant.in_stock ? "available" : "out-of-stock",
    })),
  });
}

// Las filas llegan ordenadas, así que cada grupo conserva su orden.
function toCategorias(rows: readonly CategoryRow[]): CategoriaPrincipal[] {
  return rows
    .filter((row) => row.padre_id === null)
    .map(({ id, slug, name }) => ({
      slug,
      name,
      subcategorias: rows
        .filter((row) => row.padre_id === id)
        .map((row) => ({ slug: row.slug, name: row.name })),
    }));
}

export function createSupabaseCatalog(
  client: SupabaseClient,
  { onInvalidProduct = logInvalidProduct }: SupabaseCatalogOptions = {},
): CatalogRepository {
  const variantOrder = { referencedTable: "variants" };
  const imagenOrder = { referencedTable: "imagenes" };
  // La seguridad por filas ya oculta todo lo que los visitantes no deben ver.
  const products = (porSubcategoria = false) =>
    client
      .from("products")
      .select(productColumns(porSubcategoria))
      .order("position")
      .order("id")
      .order("position", variantOrder)
      .order("id", variantOrder)
      .order("posicion", imagenOrder)
      .order("id", imagenOrder);

  return {
    async listCategories() {
      const rows = unwrap<CategoryRow[]>(
        await client
          .from("categories")
          .select("id, slug, name, padre_id")
          .order("position")
          .order("id"),
      );
      return toCategorias(rows);
    },
    async listProducts(filter) {
      const { categorySlug, slugSubcategoria } = filter ?? {};
      let query = products(slugSubcategoria !== undefined);
      if (categorySlug !== undefined) {
        query = query.eq("category.slug", categorySlug);
      }
      if (slugSubcategoria !== undefined) {
        query = query.eq("subcategoria.slug", slugSubcategoria);
      }
      const rows = unwrap<ProductRow[]>(await query);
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
    // La seguridad por filas deja ver solo productos visibles. El origen no
    // forma parte de Product.
    async origenDelAviso() {
      const rows = unwrap<{ origin: "demo" | "sample" }[]>(
        await client
          .from("products")
          .select("origin")
          .in("origin", ["demo", "sample"])
          // "demo" ordena antes que "sample", así que prevalece.
          .order("origin")
          .limit(1),
      );
      return rows[0]?.origin ?? null;
    },
  };
}
