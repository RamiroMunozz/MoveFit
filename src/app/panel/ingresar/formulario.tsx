"use client";

import { useActionState } from "react";
import { ingresar, type EstadoIngreso } from "./acciones";

// 16 px en el teléfono: con menos, iOS acerca la pantalla al tocar el campo.
const CAMPO =
  "mt-1.5 block min-h-11 w-full rounded-lg border border-field bg-surface px-3 text-base font-normal sm:text-sm";

const INICIAL: EstadoIngreso = {};

export function FormularioDeIngreso() {
  const [estado, accion, enviando] = useActionState(ingresar, INICIAL);

  return (
    <form action={accion}>
      {estado.error ? (
        <p
          role="alert"
          className="mb-3.5 rounded-lg bg-danger-surface px-3 py-2 font-medium text-danger"
        >
          {estado.error}
        </p>
      ) : null}
      <label className="mb-3.5 block text-[13px] font-semibold">
        Correo
        <input
          name="correo"
          type="email"
          autoComplete="username"
          required
          defaultValue={estado.correo}
          className={CAMPO}
        />
      </label>
      <label className="mb-3.5 block text-[13px] font-semibold">
        Contraseña
        <input
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          className={CAMPO}
        />
      </label>
      <button
        type="submit"
        disabled={enviando}
        className="min-h-11 w-full rounded-lg bg-accent px-3.5 font-semibold text-accent-ink hover:bg-accent-strong disabled:opacity-70"
      >
        {enviando ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
