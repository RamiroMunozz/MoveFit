"use client";

import { EnlaceDeMarca } from "./_components/logo";

// El único límite de errores: cubre el inicio, el layout del catálogo y todas
// las páginas. Nunca muestra el mensaje del error.

export default function Error({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-2 sm:px-6">
      <EnlaceDeMarca />
      <h1 className="titulo mt-10 text-3xl">
        No pudimos cargar la página
      </h1>
      <p className="mt-3 text-lg text-ink-muted">
        Hubo un problema al obtener la información. Vuelva a intentarlo en unos
        minutos.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="boton mt-6"
      >
        Reintentar
      </button>
    </main>
  );
}
