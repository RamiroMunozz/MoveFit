"use server";

import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { abrirPanel } from "@/composition/panel";
import type { ErrorCatalogo } from "@/domain/catalog/administracion";
import {
  preciosDistintos,
  tieneOpciones,
  validarProducto,
  type ErroresProducto,
  type Faltante,
} from "@/domain/catalog/edicion";
import { EntradaDeProducto } from "./esquema";

export type ResultadoGuardado =
  | { readonly ok: true; readonly version: number }
  | {
      readonly ok: false;
      readonly mensaje: string;
      readonly errores?: ErroresProducto;
    };

const FALTANTE: Record<Faltante, string> = {
  nombre: "nombre",
  descripcion: "descripción",
  categoria: "categoría",
  precio: "precio",
  variante: "una variante activa",
};

function mensajeDe(error: ErrorCatalogo): string {
  switch (error.codigo) {
    case "version_desactualizada":
      return "El producto cambió desde que abrió esta pantalla. Recargue la página antes de guardar.";
    case "no_publicable": {
      const lista = new Intl.ListFormat("es").format(
        error.faltantes.map((faltante) => FALTANTE[faltante]),
      );
      return `No se guardó: un producto publicado necesita ${lista}.`;
    }
    case "no_autorizado":
      return "Su cuenta no puede guardar cambios.";
  }
}

/** Crea o edita un producto. No cambia su estado. */
export async function guardarProducto(
  entrada: unknown,
): Promise<ResultadoGuardado> {
  const { catalogo } = await abrirPanel();

  const leida = EntradaDeProducto.safeParse(entrada);
  if (!leida.success) {
    return {
      ok: false,
      mensaje: "No se pudo leer el formulario. Recargue la página.",
    };
  }
  const { id, version, ...ingresado } = leida.data;

  // Se lee lo guardado aquí: lo que diga la pantalla no alcanza para borrar
  // precios ni para escribir el stock.
  const actual = version === null ? null : await catalogo.obtener(id);
  const variantes = actual?.variantes ?? [];
  const validado = validarProducto(
    // Con opciones el stock es de cada variante y la base no lo toca.
    { ...ingresado, stock: tieneOpciones(variantes) ? "" : ingresado.stock },
    { preciosDistintos: preciosDistintos(variantes) },
  );
  if (!validado.ok) {
    return {
      ok: false,
      mensaje: "Revise los campos marcados.",
      errores: validado.error,
    };
  }

  const guardado = await catalogo.guardar(id, version, validado.valor);
  if (!guardado.ok) return { ok: false, mensaje: mensajeDe(guardado.error) };

  if (version === null) {
    // Reemplaza el formulario nuevo en el historial: volver a él repetiría el id.
    redirect(`/panel/productos/${id}?creado=1`, RedirectType.replace);
  }
  refresh();
  return { ok: true, version: guardado.valor.version };
}
