import Link from "next/link";
import type { CategoriaPrincipal } from "@/domain/catalog/product";
import { CHIP, IDLE, SELECTED } from "./chip";

/** Las subcategorías de la categoría actual; nada cuando no tiene. */
export function NavSubcategorias({
  categoria,
  actual,
}: {
  categoria: CategoriaPrincipal;
  actual?: string;
}) {
  if (categoria.subcategorias.length === 0) return null;

  return (
    // El nombre evita la palabra "categorías", para no confundir con el menú.
    <nav aria-label={`Secciones de ${categoria.name}`} className="mb-6">
      <ul className="flex flex-wrap gap-2">
        {categoria.subcategorias.map(({ slug, name }) => (
          <li key={slug}>
            <Link
              href={`/categorias/${categoria.slug}/${slug}`}
              aria-current={slug === actual ? "page" : undefined}
              className={`${CHIP} ${slug === actual ? SELECTED : IDLE}`}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
