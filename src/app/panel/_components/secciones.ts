// Las secciones del panel. Una sin ruta todavía no existe: se anuncia como
// "Pronto" y no se puede abrir. Cada corte que agregue una pantalla pone la suya.

import type { NombreDeIcono } from "./icono";

export interface Seccion {
  readonly nombre: string;
  readonly icono: NombreDeIcono;
  readonly ruta?: string;
}

export interface GrupoDeSecciones {
  readonly titulo: string;
  readonly secciones: readonly Seccion[];
}

export const RESUMEN: Seccion = { nombre: "Resumen", icono: "resumen" };

export const PRODUCTOS: Seccion = {
  nombre: "Productos",
  icono: "productos",
  ruta: "/panel/productos",
};

export const REGISTRAR_VENTA: Seccion = {
  nombre: "Registrar venta",
  icono: "vender",
};

export const GRUPOS: readonly GrupoDeSecciones[] = [
  {
    titulo: "Gestión",
    secciones: [
      RESUMEN,
      PRODUCTOS,
      REGISTRAR_VENTA,
      { nombre: "Ventas", icono: "ventas" },
      { nombre: "Categorías y marcas", icono: "categorias" },
    ],
  },
  {
    titulo: "Etapas siguientes",
    secciones: [
      { nombre: "Página y animaciones", icono: "contenido" },
      { nombre: "Ofertas y combos", icono: "promos" },
      { nombre: "Estadísticas", icono: "estadisticas" },
    ],
  },
];
