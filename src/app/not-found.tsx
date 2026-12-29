import type { Metadata } from "next";
import Link from "next/link";

// Una plantilla de título no se aplica en el segmento que la define.
export const metadata: Metadata = {
  title: { absolute: "Página no encontrada | MoveFit" },
};

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-2 sm:px-6">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-xl font-extrabold tracking-tight"
      >
        MoveFit
      </Link>
      <h1 className="mt-10 text-3xl font-extrabold tracking-tight">
        Página no encontrada
      </h1>
      <p className="mt-3 text-lg text-ink-muted">
        La dirección no existe o ya no está disponible.
      </p>
      <Link
        href="/productos"
        className="mt-6 inline-flex min-h-11 items-center rounded-card bg-accent px-5 font-bold text-accent-ink"
      >
        Ver todos los productos
      </Link>
    </main>
  );
}
