import type { Resultado } from "@/domain/resultado";
import type { DatosProducto, Faltante, FichaProducto } from "./edicion";
import type { ProductStatus } from "./record";

/** Un renglón del listado del panel. */
export interface ResumenProducto {
  readonly id: string;
  readonly nombre: string;
  readonly estado: ProductStatus;
  /** La suma del stock de las variantes activas. */
  readonly stock: number;
}

/** Lo que se puede elegir al editar un producto, en el orden de la tienda. */
export interface Clasificacion {
  readonly categorias: readonly CategoriaElegible[];
  readonly marcas: readonly Elegible[];
}

export interface Elegible {
  readonly id: string;
  readonly nombre: string;
}

export interface CategoriaElegible extends Elegible {
  readonly subcategorias: readonly Elegible[];
}

/** Rechazos previstos de una escritura; el código es el que informa la base. */
export type ErrorCatalogo =
  | { readonly codigo: "no_autorizado" }
  | { readonly codigo: "version_desactualizada" }
  | { readonly codigo: "transicion_no_valida" }
  | {
      readonly codigo: "no_publicable";
      readonly faltantes: readonly Faltante[];
    };

/**
 * Lectura y escritura del catálogo por el dueño, en cualquier estado. Los fallos
 * de infraestructura rechazan la promesa.
 */
export interface AdministracionCatalogo {
  listar(): Promise<readonly ResumenProducto[]>;
  clasificacion(): Promise<Clasificacion>;
  /** Null cuando el producto no existe. */
  obtener(id: string): Promise<FichaProducto | null>;
  /**
   * Con `version` null es un alta, que repetida con el mismo id no duplica el
   * producto. Guardar no cambia el estado.
   */
  guardar(
    id: string,
    version: number | null,
    datos: DatosProducto,
  ): Promise<Resultado<{ id: string; version: number }, ErrorCatalogo>>;
  cambiarEstado(
    id: string,
    version: number,
    estado: ProductStatus,
  ): Promise<Resultado<{ version: number }, ErrorCatalogo>>;
}
