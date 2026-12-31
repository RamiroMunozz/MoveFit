// Lo escrito en el formulario del editor y cómo se arma desde lo guardado. Sin
// "use client": lo usan las páginas, en el servidor, y el editor.
import {
  preciosDistintos,
  type FichaProducto,
  type ProductoIngresado,
} from "@/domain/catalog/edicion";
import { escribirPesos } from "@/domain/catalog/pesos";

/** Lo escrito en el formulario; vacío donde no se eligió nada. */
export type Valores = {
  readonly [Campo in keyof ProductoIngresado]: string;
};

export const SIN_DATOS: Valores = {
  nombre: "",
  descripcion: "",
  categoriaId: "",
  subcategoriaId: "",
  marcaId: "",
  precio: "",
  costo: "",
  stock: "",
};

/** Lo guardado, como se carga en el formulario. */
export function valoresDe(ficha: FichaProducto): Valores {
  const activas = ficha.variantes.filter((variante) => variante.activa);
  return {
    nombre: ficha.nombre,
    descripcion: ficha.descripcion,
    categoriaId: ficha.categoriaId ?? "",
    subcategoriaId: ficha.subcategoriaId ?? "",
    marcaId: ficha.marcaId ?? "",
    // Con precios distintos queda vacío: el dueño escribe el que quiere.
    precio: preciosDistintos(ficha.variantes)
      ? ""
      : escribirPesos(activas[0]?.precio ?? null),
    costo: escribirPesos(ficha.costo),
    stock: String(activas[0]?.stock ?? 0),
  };
}
