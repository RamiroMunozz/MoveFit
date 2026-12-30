// Las secciones del panel. Una sin ruta todavía no existe: se anuncia como
// "Pronto" y no se puede abrir. Cada corte que agregue una pantalla pone la suya.

import type { NombreDeIcono } from "./icono";

export interface Seccion {
  readonly nombre: string;
  readonly icono: NombreDeIcono;
  readonly ruta?: string;
  /** Qué va a permitir hacer. */
  readonly explicacion?: string;
}

export interface GrupoDeSecciones {
  readonly titulo: string;
  readonly secciones: readonly Seccion[];
}

export const RESUMEN: Seccion = {
  nombre: "Resumen",
  icono: "resumen",
  ruta: "/panel",
};

export const PRODUCTOS: Seccion = {
  nombre: "Productos",
  icono: "productos",
  explicacion: "Cargar productos con su precio, stock y fotos, y publicarlos.",
};

export const REGISTRAR_VENTA: Seccion = {
  nombre: "Registrar venta",
  icono: "vender",
  explicacion: "Anotar una venta y descontar el stock.",
};

export const GRUPOS: readonly GrupoDeSecciones[] = [
  {
    titulo: "Gestión",
    secciones: [
      RESUMEN,
      PRODUCTOS,
      REGISTRAR_VENTA,
      {
        nombre: "Ventas",
        icono: "ventas",
        explicacion: "Consultar el historial y anular una venta.",
      },
      {
        nombre: "Categorías y marcas",
        icono: "categorias",
        explicacion: "Ordenar la tienda.",
      },
    ],
  },
  {
    titulo: "Etapas siguientes",
    secciones: [
      {
        nombre: "Página y animaciones",
        icono: "contenido",
        explicacion: "Cambiar lo que ven los clientes en la tienda.",
      },
      {
        nombre: "Ofertas y combos",
        icono: "promos",
        explicacion: "Armar precios especiales.",
      },
      {
        nombre: "Estadísticas",
        icono: "estadisticas",
        explicacion: "Ver cómo va la tienda.",
      },
    ],
  },
];
