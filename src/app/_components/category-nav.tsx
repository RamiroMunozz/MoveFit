import Link from "next/link";
import type { CategoriaPrincipal } from "@/domain/catalog/product";

// 44 px de alto como mínimo. La entrada actual se marca con peso y subrayado,
// no solo con color.
const LINK =
  "inline-flex min-h-11 items-center text-ink-muted hover:text-accent aria-[current]:font-extrabold aria-[current]:text-ink aria-[current]:underline aria-[current]:decoration-accent aria-[current]:decoration-3 aria-[current]:underline-offset-8";

/**
 * Las categorías principales y, debajo, las subcategorías de la actual. Sin
 * `currentSlug`, la página actual es el listado completo.
 */
export function CategoryNav({
  categories,
  currentSlug,
  slugSubcategoria,
}: {
  categories: readonly CategoriaPrincipal[];
  currentSlug?: string;
  slugSubcategoria?: string;
}) {
  const entries = [
    { slug: undefined, name: "Todos los productos", href: "/productos" },
    ...categories.map(({ slug, name }) => ({
      slug,
      name,
      href: `/categorias/${slug}`,
    })),
  ];
  const current = categories.find(({ slug }) => slug === currentSlug);
  // En una subcategoría, la categoría superior queda marcada, pero la página
  // actual es otra.
  const marca = slugSubcategoria === undefined ? "page" : "true";

  return (
    <div className="mb-6">
      <nav aria-label="Categorías">
        <ul className="flex flex-wrap gap-x-6">
          {entries.map(({ slug, name, href }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={slug === currentSlug ? marca : undefined}
                className={`${LINK} text-lg`}
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {current && current.subcategorias.length > 0 ? (
        // El nombre evita la palabra "categorías", para no confundir los dos.
        <nav
          aria-label={`Secciones de ${current.name}`}
          className="mt-2 border-t border-line pt-1"
        >
          <ul className="flex flex-wrap gap-x-6">
            {current.subcategorias.map(({ slug, name }) => (
              <li key={slug}>
                <Link
                  href={`/categorias/${current.slug}/${slug}`}
                  aria-current={slug === slugSubcategoria ? "page" : undefined}
                  className={`${LINK} text-base`}
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
