"use client";

// La barra lateral desde "lg" y, en pantallas angostas, el menú que abre la
// barra inferior. El menú es un "popover" del navegador: cierra con Escape o al
// tocar afuera.

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icono } from "./icono";
import {
  GRUPOS,
  PRODUCTOS,
  REGISTRAR_VENTA,
  RESUMEN,
  type Seccion,
} from "./secciones";

const ID = "menu-panel";

/** La sección de la pantalla actual, incluidas sus páginas internas. */
function esActual(ruta: string, seccion: Seccion): "page" | undefined {
  const propia = seccion.ruta;
  return propia && (ruta === propia || ruta.startsWith(`${propia}/`))
    ? "page"
    : undefined;
}

const ENLACE =
  "flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 font-medium lg:text-[13px] text-ink-muted hover:bg-surface-muted hover:text-ink aria-[current]:bg-selected aria-[current]:font-semibold aria-[current]:text-ink aria-[current]:[&>svg]:text-accent";

function Entrada({ seccion, ruta }: { seccion: Seccion; ruta: string }) {
  if (!seccion.ruta) {
    return (
      <span
        aria-disabled="true"
        className="flex min-h-11 items-center gap-2 px-2.5 font-medium text-ink-muted lg:text-[13px]"
      >
        <Icono nombre={seccion.icono} />
        <span className="min-w-0 flex-1">{seccion.nombre}</span>
        <span className="text-[10.5px] font-normal">
          Pronto
        </span>
      </span>
    );
  }
  return (
    <Link
      href={seccion.ruta}
      aria-current={esActual(ruta, seccion)}
      className={ENLACE}
    >
      <Icono nombre={seccion.icono} />
      {seccion.nombre}
    </Link>
  );
}

function cerrarMenu() {
  const menu = document.getElementById(ID);
  if (menu?.matches(":popover-open")) menu.hidePopover();
}

export function BarraLateral({ pie }: { pie: ReactNode }) {
  const ruta = usePathname();

  // También al volver atrás.
  useEffect(cerrarMenu, [ruta]);

  return (
    <aside
      id={ID}
      popover="auto"
      className="panel-lateral"
      onClick={(evento) => {
        if ((evento.target as Element).closest("a")) cerrarMenu();
      }}
    >
      <div className="flex items-center gap-2 px-2 pt-1 pb-4">
        <Image
          src="/marca/isotipo.svg"
          alt=""
          width={193}
          height={83}
          loading="eager"
          className="h-5 w-auto"
        />
        <Image
          src="/marca/nombre.svg"
          alt="MoveFit"
          width={376}
          height={48}
          loading="eager"
          className="h-3 w-auto"
        />
      </div>
      <nav aria-label="Secciones del panel">
        {GRUPOS.map(({ titulo, secciones }) => (
          <div key={titulo}>
            <p className="px-2.5 pt-4 pb-1.5 text-xs text-ink-muted">
              {titulo}
            </p>
            <ul>
              {secciones.map((seccion) => (
                <li key={seccion.nombre}>
                  <Entrada seccion={seccion} ruta={ruta} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {pie}
    </aside>
  );
}

const ACCESO =
  "flex min-h-15 flex-col items-center justify-center gap-0.5 text-[11.5px] font-medium text-ink-muted aria-[current]:font-semibold aria-[current]:text-ink aria-[current]:[&>svg]:text-accent";

export function BarraInferior() {
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    const menu = document.getElementById(ID);
    const alCambiar = (evento: Event) =>
      setAbierto((evento as ToggleEvent).newState === "open");
    menu?.addEventListener("toggle", alCambiar);
    return () => menu?.removeEventListener("toggle", alCambiar);
  }, []);

  return (
    <nav
      aria-label="Accesos rápidos"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-line bg-surface lg:hidden"
    >
      {[
        { seccion: RESUMEN, corto: "Resumen" },
        { seccion: PRODUCTOS, corto: "Productos" },
        { seccion: REGISTRAR_VENTA, corto: "Vender" },
      ].map(({ seccion, corto }) =>
        seccion.ruta ? (
          <Link
            key={corto}
            href={seccion.ruta}
            aria-current={esActual(ruta, seccion)}
            onClick={cerrarMenu}
            className={ACCESO}
          >
            <Icono nombre={seccion.icono} />
            {corto}
          </Link>
        ) : (
          <span
            key={corto}
            aria-disabled="true"
            className={`${ACCESO} opacity-70`}
          >
            <Icono nombre={seccion.icono} />
            {corto}
            <span className="text-[10px] leading-none">Pronto</span>
          </span>
        ),
      )}
      <button type="button" popoverTarget={ID} className={ACCESO}>
        <Icono nombre="mas" />
        {abierto ? "Cerrar" : "Más"}
      </button>
    </nav>
  );
}
