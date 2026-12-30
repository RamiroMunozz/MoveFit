import type { Metadata } from "next";
import Link from "next/link";
import { EnlaceDeMarca } from "./_components/logo";

// Una plantilla de título no se aplica en el segmento que la define.
export const metadata: Metadata = {
  title: { absolute: "Página no encontrada | MoveFit" },
};

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-2 sm:px-6">
      <EnlaceDeMarca />
      <h1 className="titulo mt-10 text-3xl">
        Página no encontrada
      </h1>
      <p className="mt-3 text-lg text-ink-muted">
        La dirección no existe o ya no está disponible.
      </p>
      <Link
        href="/productos"
        className="boton mt-6"
      >
        Ver todos los productos
      </Link>
    </main>
  );
}
