// El catálogo visto por el dueño. Necesita un cliente con su sesión: con otro, la
// base no muestra ni escribe nada.

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AdministracionCatalogo,
  ErrorCatalogo,
} from "@/domain/catalog/administracion";
import { slugDesde } from "@/domain/catalog/direccion";
import type { FichaProducto } from "@/domain/catalog/edicion";
import { centavos, type Centavos } from "@/domain/catalog/money";
import type { OptionValues } from "@/domain/catalog/product";
import type { ProductStatus } from "@/domain/catalog/record";
import type { Resultado } from "@/domain/resultado";
import { errorDeCatalogo, type ErrorDeBase } from "./errores";

interface ResumenRow {
  id: string;
  name: string;
  status: ProductStatus;
  variants: { stock: number; is_active: boolean }[];
}

interface FichaRow {
  id: string;
  slug: string | null;
  version: number;
  status: ProductStatus;
  name: string;
  description: string;
  category_id: string | null;
  subcategoria_id: string | null;
  marca_id: string | null;
  costo_centavos: number | null;
  variants: {
    id: string;
    option_values: string[];
    price_centavos: number | null;
    stock: number;
    is_active: boolean;
  }[];
}

// Un id con otra forma haría fallar la consulta en lugar de no encontrar nada.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Un fallo nunca debe parecer un catálogo vacío.
function filas<T>({
  data,
  error,
}: {
  data: unknown;
  error: ErrorDeBase | null;
}): T[] {
  if (error) {
    throw new Error(`No se pudo leer el catálogo: ${error.message}`, {
      cause: error,
    });
  }
  return data as T[];
}

/** El rechazo previsto como resultado; cualquier otro error se lanza. */
function escritura<T>(
  { data, error }: { data: unknown; error: ErrorDeBase | null },
  accion: string,
): Resultado<T, ErrorCatalogo> {
  if (!error) return { ok: true, valor: data as T };
  const rechazo = errorDeCatalogo(error);
  if (rechazo) return { ok: false, error: rechazo };
  throw new Error(`No se pudo ${accion}: ${error.message}`, { cause: error });
}

const importe = (valor: number | null): Centavos | null =>
  valor === null ? null : centavos(valor);

function toFicha(row: FichaRow): FichaProducto {
  return {
    id: row.id,
    slug: row.slug,
    version: row.version,
    estado: row.status,
    nombre: row.name,
    descripcion: row.description,
    categoriaId: row.category_id,
    subcategoriaId: row.subcategoria_id,
    marcaId: row.marca_id,
    costo: importe(row.costo_centavos),
    variantes: row.variants.map((variant) => ({
      id: variant.id,
      valores: variant.option_values as unknown as OptionValues,
      precio: importe(variant.price_centavos),
      stock: variant.stock,
      activa: variant.is_active,
    })),
  };
}

export function createSupabaseAdministracion(
  client: SupabaseClient,
): AdministracionCatalogo {
  return {
    async listar() {
      const rows = filas<ResumenRow>(
        await client
          .from("products")
          .select("id, name, status, variants(stock, is_active)")
          .order("position")
          .order("id"),
      );
      return rows.map(({ id, name, status, variants }) => ({
        id,
        nombre: name,
        estado: status,
        stock: variants.reduce(
          (total, { stock, is_active }) => (is_active ? total + stock : total),
          0,
        ),
      }));
    },
    async obtener(id) {
      if (!UUID.test(id)) return null;
      const variantOrder = { referencedTable: "variants" };
      const [row] = filas<FichaRow>(
        await client
          .from("products")
          .select(
            "id, slug, version, status, name, description, category_id, " +
              "subcategoria_id, marca_id, costo_centavos, " +
              "variants(id, option_values, price_centavos, stock, is_active)",
          )
          .eq("id", id)
          .order("position", variantOrder)
          .order("id", variantOrder),
      );
      return row ? toFicha(row) : null;
    },
    async guardar(id, version, datos) {
      const resultado = escritura<{ id: string; version: number }>(
        await client.rpc("guardar_producto", {
          p_id: id,
          p_version: version,
          p_datos: {
            nombre: datos.nombre,
            // La base solo la usa si el producto todavía no tiene una.
            slug: slugDesde(datos.nombre),
            descripcion: datos.descripcion,
            categoria_id: datos.categoriaId,
            subcategoria_id: datos.subcategoriaId,
            marca_id: datos.marcaId,
            precio: datos.precio,
            costo: datos.costo,
            stock: datos.stock,
          },
        }),
        "guardar el producto",
      );
      if (!resultado.ok) return resultado;
      const { valor } = resultado;
      return { ok: true, valor: { id: valor.id, version: valor.version } };
    },
    async cambiarEstado(id, version, estado) {
      const resultado = escritura<number>(
        await client.rpc("cambiar_estado_producto", {
          p_id: id,
          p_version: version,
          p_estado: estado,
        }),
        "cambiar el estado del producto",
      );
      if (!resultado.ok) return resultado;
      return { ok: true, valor: { version: resultado.valor } };
    },
  };
}
