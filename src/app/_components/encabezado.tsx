import type { CategoriaPrincipal } from "@/domain/catalog/product";
import { EnlaceDeMarca } from "./logo";
import { MenuPrincipal } from "./menu-principal";

export function Encabezado({
  categories,
}: {
  categories: readonly CategoriaPrincipal[];
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="cabecera-fila mx-auto flex min-h-(--alto-encabezado) w-full max-w-6xl items-center justify-between gap-x-8 px-4 sm:px-6 lg:min-h-18 lg:justify-start">
        <EnlaceDeMarca />
        <MenuPrincipal categories={categories} />
      </div>
      <div
        aria-hidden="true"
        className="avance absolute -bottom-px left-0 h-0.75 w-full bg-accent"
      />
    </header>
  );
}
