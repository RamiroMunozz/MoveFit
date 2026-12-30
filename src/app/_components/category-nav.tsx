import Link from "next/link";
import type { ComponentProps } from "react";
import type { CategoriaPrincipal } from "@/domain/catalog/product";

// En el menú desplegable cada entrada es una fila; en escritorio, el encabezado
// se achica solo con 72 px de alto. La actual se marca con peso y el corte rojo,
// no solo con color. El contorno va hacia adentro para no recortarse.
const LINK =
  "menu-enlace flex min-h-12 items-center font-medium focus-visible:-outline-offset-3 aria-[current]:font-extrabold lg:min-h-18 lg:whitespace-nowrap";

/**
 * El listado completo y las categorías principales; en el menú desplegable,
 * también sus subcategorías. `currentSlug` es la categoría actual; undefined
 * marca el listado y null no marca nada.
 */
export function CategoryNav({
  categories,
  currentSlug,
  slugSubcategoria,
  ...nav
}: {
  categories: readonly CategoriaPrincipal[];
  currentSlug?: string | null;
  slugSubcategoria?: string;
} & ComponentProps<"nav">) {
  const entries = [
    { slug: undefined, name: "Productos", href: "/productos", sub: [] },
    ...categories.map(({ slug, name, subcategorias }) => ({
      slug,
      name,
      href: `/categorias/${slug}`,
      sub: subcategorias,
    })),
  ];
  // En una subcategoría, la categoría superior queda marcada, pero la página
  // actual es otra.
  const marca = slugSubcategoria === undefined ? "page" : "true";

  return (
    <nav aria-label="Categorías" {...nav}>
      <ul className="lg:flex lg:gap-x-7">
        {entries.map(({ slug, name, href, sub }) => (
          <li key={href} className="border-b border-line lg:border-0">
            <Link
              href={href}
              aria-current={slug === currentSlug ? marca : undefined}
              className={`${LINK} text-lg lg:text-base`}
            >
              {name}
            </Link>
            {sub.length > 0 ? (
              <ul className="pl-4 lg:hidden">
                {sub.map((entrada) => (
                  <li key={entrada.slug}>
                    <Link
                      href={`${href}/${entrada.slug}`}
                      aria-current={
                        slug === currentSlug &&
                        entrada.slug === slugSubcategoria
                          ? "page"
                          : undefined
                      }
                      className={`${LINK} text-base text-ink-muted aria-[current]:text-ink`}
                    >
                      {entrada.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </nav>
  );
}
