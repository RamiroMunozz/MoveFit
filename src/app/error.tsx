"use client";

// El único límite de errores: cubre el inicio, el layout del catálogo y todas
// las páginas. Nunca muestra el mensaje del error.

export default function Error({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight">
        No pudimos cargar la página
      </h1>
      <p className="mt-3 text-lg text-ink-muted">
        Hubo un problema al obtener la información. Vuelva a intentarlo en unos
        minutos.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-6 inline-flex min-h-11 items-center rounded-card bg-accent px-5 font-bold text-accent-ink"
      >
        Reintentar
      </button>
    </main>
  );
}
