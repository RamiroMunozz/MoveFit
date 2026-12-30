const TRAZOS = {
  resumen: "M3 12l9-8 9 8M5 10v10h14V10",
  productos: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
  vender: "M12 5v14M5 12h14",
  ventas: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  categorias: "M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01",
  contenido: "M3 4h18v16H3zM3 9h18M8 9v11",
  promos: "M19 5L5 19M7 7h.01M17 17h.01",
  estadisticas: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  mas: "M4 6h16M4 12h16M4 18h16",
} as const;

export type NombreDeIcono = keyof typeof TRAZOS;

/** Decorativo: el nombre accesible lo da el texto que lo acompaña. */
export function Icono({
  nombre,
  className = "",
}: {
  nombre: NombreDeIcono;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`size-4.5 shrink-0 fill-none stroke-current stroke-[1.8] ${className}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
