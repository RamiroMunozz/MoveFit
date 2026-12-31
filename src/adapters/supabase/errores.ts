// Los errores de negocio de las funciones de la base: código "P0001", el nombre
// del rechazo en "message" y sus datos en JSON en "details".

import type { ErrorCatalogo } from "@/domain/catalog/administracion";
import type { Faltante } from "@/domain/catalog/edicion";

export interface ErrorDeBase {
  readonly code?: string;
  readonly message: string;
  readonly details?: string | null;
}

const FALTANTES: ReadonlySet<unknown> = new Set<Faltante>([
  "nombre",
  "descripcion",
  "categoria",
  "precio",
  "variante",
]);

/**
 * El rechazo previsto que informa la base, o null para cualquier otro error, que
 * quien llama debe lanzar.
 */
export function errorDeCatalogo({
  code,
  message,
  details,
}: ErrorDeBase): ErrorCatalogo | null {
  if (code !== "P0001") return null;
  switch (message) {
    case "no_autorizado":
    case "version_desactualizada":
    case "transicion_no_valida":
      return { codigo: message };
    case "no_publicable": {
      const faltantes = leerFaltantes(details);
      return faltantes && { codigo: message, faltantes };
    }
    default:
      return null;
  }
}

function leerFaltantes(
  detalle: string | null | undefined,
): readonly Faltante[] | null {
  try {
    const { faltantes } = JSON.parse(detalle ?? "");
    return Array.isArray(faltantes) &&
      faltantes.every((faltante) => FALTANTES.has(faltante))
      ? faltantes
      : null;
  } catch {
    return null;
  }
}
