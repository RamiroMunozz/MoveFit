"use client";

import type { PointerEvent, ReactNode } from "react";

/** Inclina su contenido hacia el cursor. Con el dedo no hace nada. */
export function Inclinable({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  function inclinar(evento: PointerEvent<HTMLDivElement>) {
    if (evento.pointerType !== "mouse") return;
    const nodo = evento.currentTarget;
    const caja = nodo.getBoundingClientRect();
    const x = (evento.clientX - caja.left) / caja.width;
    const y = (evento.clientY - caja.top) / caja.height;
    nodo.style.setProperty("--ry", `${(x - 0.5) * 16}deg`);
    nodo.style.setProperty("--rx", `${(0.5 - y) * 16}deg`);
    nodo.style.setProperty("--x", `${x * 100}%`);
    nodo.style.setProperty("--y", `${y * 100}%`);
    nodo.dataset.activa = "";
  }

  return (
    <div
      data-inclinable
      onPointerMove={inclinar}
      onPointerLeave={(evento) => delete evento.currentTarget.dataset.activa}
      className={`inclinable ${className}`}
    >
      {children}
    </div>
  );
}
