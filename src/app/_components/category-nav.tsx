import Link from "next/link";
import type { Category } from "@/domain/catalog/product";

/** Without `currentSlug`, the full listing is the current page. */
export function CategoryNav({
  categories,
  currentSlug,
}: {
  categories: readonly Category[];
  currentSlug?: string;
}) {
  const entries = [
    { slug: undefined, name: "Todos los productos", href: "/productos" },
    ...categories.map(({ slug, name }) => ({
      slug,
      name,
      href: `/categorias/${slug}`,
    })),
  ];

  return (
    <nav aria-label="Categorías" className="mb-6">
      <ul className="flex flex-wrap gap-x-6">
        {entries.map(({ slug, name, href }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={slug === currentSlug ? "page" : undefined}
              className="inline-flex min-h-11 items-center text-lg text-ink-muted hover:text-accent aria-[current=page]:font-extrabold aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-3 aria-[current=page]:underline-offset-8"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
