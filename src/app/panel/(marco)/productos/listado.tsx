"use client";

// La lista de productos con su buscador. Filtra en el navegador lo que ya llegó:
// responde al escribir y no envía la consulta a ningún lado.

import Link from "next/link";
import { useRef, useState } from "react";
import type { ResumenProducto } from "@/domain/catalog/administracion";
import { filtrarPorNombre } from "@/domain/catalog/busqueda";
import { Estado } from "./estado";

export function Listado({
  productos,
}: {
  productos: readonly ResumenProducto[];
}) {
  const [consulta, setConsulta] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const encontrados = filtrarPorNombre(productos, consulta);
  const buscando = consulta.trim() !== "";

  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-surface">
      <div className="border-b border-line px-4.5 py-3">
        {/* 16 px en el teléfono: con menos, iOS acerca la pantalla. */}
        <input
          ref={campo}
          type="search"
          aria-label="Buscar productos"
          placeholder="Buscar por nombre"
          value={consulta}
          onChange={(evento) => setConsulta(evento.target.value)}
          className="block min-h-11 w-full rounded-lg border border-field bg-surface-muted px-3 text-base sm:max-w-85 sm:text-sm"
        />
        {/* Siempre presente, para que se anuncie cuando cambia. */}
        <p role="status" className="text-ink-muted not-empty:mt-1.5">
          {buscando
            ? `${encontrados.length} de ${productos.length} productos`
            : ""}
        </p>
      </div>

      {encontrados.length === 0 ? (
        <div className="px-4.5 py-8 text-center">
          <p className="mb-4 wrap-anywhere">
            Ningún producto coincide con «{consulta.trim()}».
          </p>
          <button
            type="button"
            onClick={() => {
              setConsulta("");
              campo.current?.focus();
            }}
            className="min-h-11 rounded-lg border border-field bg-surface px-3.5 font-semibold hover:bg-surface-muted"
          >
            Borrar búsqueda
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {encontrados.map(({ id, nombre, estado, stock }) => (
            <li key={id}>
              <Link
                href={`/panel/productos/${id}`}
                className="flex min-h-15 items-center justify-between gap-3 px-4.5 py-2.5 hover:bg-surface-muted"
              >
                <span className="min-w-0">
                  <span className="block font-medium wrap-anywhere">
                    {nombre}
                  </span>
                  <span className="block text-ink-muted">Stock: {stock}</span>
                </span>
                <Estado estado={estado} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
