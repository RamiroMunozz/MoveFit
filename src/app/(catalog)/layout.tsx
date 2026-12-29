import Link from "next/link";

export default function CatalogLayout({ children }: LayoutProps<"/">) {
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
          Catálogo de muestra: los productos y precios son ejemplos.
        </span>
      </p>
      {children}
    </>
  );
}
