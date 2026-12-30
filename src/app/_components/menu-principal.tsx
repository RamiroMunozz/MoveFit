"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CategoriaPrincipal } from "@/domain/catalog/product";
import { CategoryNav } from "./category-nav";

const ID = "menu-principal";
const BARRA = "absolute left-0 h-0.5 w-full bg-ink";
const sinCambios = () => () => {};

/**
 * En teléfonos y tabletas, un botón que despliega el menú; en escritorio, el
 * menú a la vista. El desplegable es un "popover" del navegador: abre, cierra
 * con Escape o al tocar afuera y sirve sin JavaScript.
 */
export function MenuPrincipal({
  categories,
}: {
  categories: readonly CategoriaPrincipal[];
}) {
  const ruta = usePathname();
  const menu = useRef<HTMLElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  // Sin JavaScript el navegador ya informa el estado: no se escribe el atributo.
  const activo = useSyncExternalStore(
    sinCambios,
    () => true,
    () => false,
  );

  function cerrar() {
    if (menu.current?.matches(":popover-open")) menu.current.hidePopover();
  }

  // También al volver atrás.
  useEffect(cerrar, [ruta]);

  // El layout no sabe qué página se muestra: la sección actual sale de la URL,
  // también al dibujarse en el servidor.
  const [seccion, slug, subcategoria] = ruta.split("/").slice(1);
  const currentSlug =
    seccion === "categorias"
      ? slug
      : seccion === "productos" && !slug
        ? undefined
        : null;

  return (
    <>
      <button
        ref={boton}
        type="button"
        popoverTarget={ID}
        aria-label="Menú"
        aria-expanded={activo ? abierto : undefined}
        className="-mr-2 inline-flex size-12 items-center justify-center lg:hidden"
      >
        {/* Tres barras que forman una cruz cuando el menú está abierto. */}
        <span aria-hidden="true" className="relative block h-4 w-6">
          <span
            className={`${BARRA} ${abierto ? "top-1.75 rotate-45" : "top-0"}`}
          />
          <span className={`${BARRA} top-1.75 ${abierto ? "opacity-0" : ""}`} />
          <span
            className={`${BARRA} ${abierto ? "top-1.75 -rotate-45" : "top-3.5"}`}
          />
        </span>
      </button>
      <CategoryNav
        ref={menu}
        id={ID}
        popover="auto"
        className="menu"
        categories={categories}
        currentSlug={currentSlug}
        slugSubcategoria={subcategoria}
        onToggle={(evento) => {
          const abre = evento.newState === "open";
          setAbierto(abre);
          if (abre) menu.current?.querySelector("a")?.focus();
        }}
        onClick={(evento) => {
          if ((evento.target as Element).closest("a")) cerrar();
        }}
        // Al salir con el teclado, el menú no queda abierto detrás del foco.
        onBlur={({ relatedTarget }) => {
          if (
            relatedTarget &&
            relatedTarget !== boton.current &&
            !menu.current?.contains(relatedTarget)
          ) {
            cerrar();
          }
        }}
      />
    </>
  );
}
