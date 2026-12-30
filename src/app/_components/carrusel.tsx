"use client";

import { useRef, useSyncExternalStore, type ReactNode } from "react";

const BOTON =
  "size-11 border border-line text-2xl hover:border-accent hover:bg-accent hover:text-accent-ink";

const sinCambios = () => () => {};

/**
 * Una fila que se desliza con el dedo, con las flechas del teclado o con sus
 * botones. No avanza sola.
 */
export function Carrusel({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  const fila = useRef<HTMLDivElement>(null);
  // Los botones necesitan JavaScript: no existen en el HTML del servidor.
  const activo = useSyncExternalStore(
    sinCambios,
    () => true,
    () => false,
  );

  function mover(sentido: -1 | 1) {
    fila.current?.scrollBy({ left: fila.current.clientWidth * 0.8 * sentido });
  }

  return (
    <section>
      <div className="flex items-end justify-between gap-4">
        <h2 className="titulo text-3xl">{titulo}</h2>
        {activo ? (
          <div className="flex gap-1.5">
            <button
              type="button"
              aria-label="Productos anteriores"
              onClick={() => mover(-1)}
              className={BOTON}
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Más productos"
              onClick={() => mover(1)}
              className={BOTON}
            >
              ›
            </button>
          </div>
        ) : null}
      </div>
      {/* La fila recibe el foco: así las flechas del teclado la desplazan. */}
      <div
        ref={fila}
        role="region"
        aria-label={titulo}
        tabIndex={0}
        className="carrusel -mx-2 mt-2"
      >
        <ul className="contents">{children}</ul>
      </div>
    </section>
  );
}
