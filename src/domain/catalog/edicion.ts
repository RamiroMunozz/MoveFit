// Reglas de edición de un producto desde el panel.
import type { Resultado } from "@/domain/resultado";
import type { Centavos } from "./money";
import { leerPesos } from "./pesos";
import type { OptionValues } from "./product";
import type { ProductStatus } from "./record";

/** El mismo límite que impone la base. */
const STOCK_MAXIMO = 1_000_000;

/** Lo escrito en el formulario, todavía sin validar. */
export interface ProductoIngresado {
  readonly nombre: string;
  readonly descripcion: string;
  readonly categoriaId: string | null;
  readonly subcategoriaId: string | null;
  readonly marcaId: string | null;
  readonly precio: string;
  readonly costo: string;
  readonly stock: string;
}

/** Lo que se guarda de un producto. */
export interface DatosProducto {
  readonly nombre: string;
  readonly descripcion: string;
  readonly categoriaId: string;
  readonly subcategoriaId: string | null;
  readonly marcaId: string | null;
  /** Null en un borrador sin precio. */
  readonly precio: Centavos | null;
  /** Null cuando no se cargó, que no es lo mismo que cero. */
  readonly costo: Centavos | null;
  readonly stock: number;
}

export type ErroresProducto = Partial<
  Record<keyof ProductoIngresado, string>
>;

export interface VarianteFicha {
  readonly id: string;
  readonly valores: OptionValues;
  /** Null mientras un borrador no tenga precio. */
  readonly precio: Centavos | null;
  readonly stock: number;
  readonly activa: boolean;
}

/** Un producto tal como está guardado, visto por el dueño. */
export interface FichaProducto {
  readonly id: string;
  readonly slug: string | null;
  readonly version: number;
  readonly estado: ProductStatus;
  readonly nombre: string;
  readonly descripcion: string;
  readonly categoriaId: string | null;
  readonly subcategoriaId: string | null;
  readonly marcaId: string | null;
  readonly costo: Centavos | null;
  readonly variantes: readonly VarianteFicha[];
}

/** Algo que impide publicar. */
export type Faltante =
  | "nombre"
  | "descripcion"
  | "categoria"
  | "precio"
  | "variante";

/**
 * Valida lo ingresado y devuelve los datos a guardar, o un mensaje por cada
 * campo que falla. Con `preciosDistintos`, las variantes guardadas no comparten
 * el precio y solo se unifican si el dueño escribe uno.
 */
export function validarProducto(
  ingresado: ProductoIngresado,
  { preciosDistintos = false } = {},
): Resultado<DatosProducto, ErroresProducto> {
  const errores: ErroresProducto = {};

  const nombre = ingresado.nombre.trim();
  if (nombre === "") {
    errores.nombre = "Escriba el nombre del producto.";
  }

  const { categoriaId } = ingresado;
  if (categoriaId === null) {
    errores.categoriaId = "Elija una categoría.";
  }

  const precio = leerImporte(ingresado.precio);
  if (precio === undefined) {
    errores.precio = mensajeDeImporte("precio");
  } else if (precio === null && preciosDistintos) {
    errores.precio =
      "Las variantes tienen precios distintos: ingrese el precio que tendrán todas.";
  }

  const costo = leerImporte(ingresado.costo);
  if (costo === undefined) {
    errores.costo = mensajeDeImporte("costo");
  }

  const stock = leerStock(ingresado.stock);
  if (stock === undefined) {
    errores.stock = "El stock debe ser un número entero entre 0 y 1.000.000.";
  }

  if (
    Object.keys(errores).length > 0 ||
    categoriaId === null ||
    precio === undefined ||
    costo === undefined ||
    stock === undefined
  ) {
    return { ok: false, error: errores };
  }

  return {
    ok: true,
    valor: {
      nombre,
      descripcion: ingresado.descripcion.trim(),
      categoriaId,
      subcategoriaId: ingresado.subcategoriaId,
      marcaId: ingresado.marcaId,
      precio,
      costo,
      stock,
    },
  };
}

/**
 * Qué le falta a un producto para publicarse; vacío si puede publicarse. La base
 * exige lo mismo. Las fotos, el costo y el stock no son obligatorios.
 */
export function faltantesParaPublicar(
  ficha: FichaProducto,
): readonly Faltante[] {
  const activas = variantesActivas(ficha.variantes);
  const faltantes: Faltante[] = [];

  if (ficha.nombre.trim() === "") faltantes.push("nombre");
  if (ficha.descripcion.trim() === "") faltantes.push("descripcion");
  if (ficha.categoriaId === null) faltantes.push("categoria");
  if (activas.some((variante) => variante.precio === null)) {
    faltantes.push("precio");
  }
  if (activas.length === 0) faltantes.push("variante");

  return faltantes;
}

/**
 * Verdadero cuando el producto tiene opciones, así que su stock se maneja por
 * variante. También cuentan las desactivadas.
 */
export function tieneOpciones(variantes: readonly VarianteFicha[]): boolean {
  return variantes.some((variante) => variante.valores.length > 0);
}

/** Verdadero cuando las variantes activas no comparten un mismo precio. */
export function preciosDistintos(
  variantes: readonly VarianteFicha[],
): boolean {
  const precios = variantesActivas(variantes).map((variante) => variante.precio);
  return new Set(precios).size > 1;
}

function variantesActivas(
  variantes: readonly VarianteFicha[],
): readonly VarianteFicha[] {
  return variantes.filter((variante) => variante.activa);
}

/** Null para un campo vacío; undefined para un texto que no es un importe. */
function leerImporte(texto: string): Centavos | null | undefined {
  if (texto.trim() === "") return null;
  return leerPesos(texto) ?? undefined;
}

function mensajeDeImporte(campo: "precio" | "costo"): string {
  return `Escriba el ${campo} en pesos enteros, sin signos ni decimales.`;
}

/** Un campo vacío es stock cero; undefined para un texto que no es un stock. */
function leerStock(texto: string): number | undefined {
  const limpio = texto.trim();
  if (limpio === "") return 0;
  const stock = Number(limpio);
  return /^\d+$/.test(limpio) && stock <= STOCK_MAXIMO ? stock : undefined;
}
