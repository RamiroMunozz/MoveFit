import Link from "next/link";
import { getCatalog } from "@/composition/catalog";

// El aviso sale de los datos. Un layout no se vuelve a dibujar al navegar, así
// que después de cargar o eliminar la demo hay que recargar la página.
export default async function CatalogLayout({ children }: LayoutProps<"/">) {
  const catalog = await getCatalog();
  const aviso = (await catalog.esDemo())
    ? "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados."
    : "Catálogo de muestra: los productos y precios son ejemplos.";

  return (
    <>
      <header className="mx-auto w-full max-w-6xl px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-xl font-extrabold tracking-tight"
        >
          MoveFit
        </Link>
      </header>
      <p className="bg-notice text-ink">
        <span className="mx-auto block max-w-6xl px-4 py-2 text-sm font-medium text-balance sm:px-6">
          {aviso}
        </span>
      </p>
      {children}
    </>
  );
}
