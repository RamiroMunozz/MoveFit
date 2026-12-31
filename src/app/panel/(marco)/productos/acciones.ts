"use server";

import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { abrirPanel } from "@/composition/panel";
import type { ErrorCatalogo } from "@/domain/catalog/administracion";
import {
  faltantesParaPublicar,
  preciosDistintos,
  tieneOpciones,
  validarProducto,
  type ErroresProducto,
  type Faltante,
} from "@/domain/catalog/edicion";
import type { ProductStatus } from "@/domain/catalog/record";
import { CambioDeEstado, EntradaDeProducto } from "./esquema";

export type ResultadoGuardado =
  | { readonly ok: true; readonly version: number }
  | {
      readonly ok: false;
      readonly mensaje: string;
      readonly errores?: ErroresProducto;
    };

export type ResultadoEstado =
  | { readonly ok: true; readonly version: number; readonly mensaje: string }
  | { readonly ok: false; readonly mensaje: string };

const CONFIRMACION: Record<ProductStatus, string> = {
  published: "Producto publicado.",
  archived: "Producto archivado.",
  draft: "Producto restaurado como borrador.",
};

const FALTANTE: Record<Faltante, string> = {
  nombre: "nombre",
  descripcion: "descripción",
  categoria: "categoría",
  precio: "precio",
  variante: "una variante activa",
};

function mensajeDe(
  error: ErrorCatalogo,
  accion: "guardar" | "cambiar el estado",
): string {
  const guardando = accion === "guardar";
  switch (error.codigo) {
    case "version_desactualizada":
      return `El producto cambió desde que abrió esta pantalla. Recargue la página antes de ${guardando ? "guardar" : "continuar"}.`;
    case "transicion_no_valida":
      return "El estado del producto no admite esa acción. Recargue la página.";
    case "no_publicable": {
      const lista = new Intl.ListFormat("es").format(
        error.faltantes.map((faltante) => FALTANTE[faltante]),
      );
      return `No se ${guardando ? "guardó" : "publicó"}: un producto publicado necesita ${lista}.`;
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
  if (!guardado.ok) {
    return { ok: false, mensaje: mensajeDe(guardado.error, "guardar") };
  }

  if (version === null) {
    // Reemplaza el formulario nuevo en el historial: volver a él repetiría el id.
    redirect(`/panel/productos/${id}?creado=1`, RedirectType.replace);
  }
  refresh();
  return { ok: true, version: guardado.valor.version };
}

/** Publica, archiva o restaura como borrador. No guarda lo escrito. */
export async function cambiarEstadoProducto(
  entrada: unknown,
): Promise<ResultadoEstado> {
  const { catalogo } = await abrirPanel();

  const leida = CambioDeEstado.safeParse(entrada);
  if (!leida.success) {
    return {
      ok: false,
      mensaje: "No se pudo leer el pedido. Recargue la página.",
    };
  }
  const { id, version, estado } = leida.data;

  if (estado === "published") {
    const ficha = await catalogo.obtener(id);
    // La dirección la crea el guardado. Sin ella, y sin otro faltante, la base
    // fallaría en una restricción en lugar de decir qué hacer.
    if (ficha?.slug === null && faltantesParaPublicar(ficha).length === 0) {
      return {
        ok: false,
        mensaje:
          "No se publicó: guarde el producto para crear su dirección web y vuelva a publicarlo.",
      };
    }
  }

  const cambiado = await catalogo.cambiarEstado(id, version, estado);
  if (!cambiado.ok) {
    return {
      ok: false,
      mensaje: mensajeDe(cambiado.error, "cambiar el estado"),
    };
  }
  refresh();
  return {
    ok: true,
    version: cambiado.valor.version,
    mensaje: CONFIRMACION[estado],
  };
}
