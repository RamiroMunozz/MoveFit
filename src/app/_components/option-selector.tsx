import Link from "next/link";
import type { OptionChoice, OptionGroup } from "@/domain/catalog/selection";

// Los estados difieren en borde, grosor de letra y texto, no solo en color.
// El padding horizontal compensa el borde, así seleccionar no mueve nada.
const CHIP =
  "inline-flex min-h-12 min-w-14 items-center justify-center gap-2 rounded-card text-lg";
const IDLE = "border border-ink-muted px-4.5 hover:bg-surface-muted";
const SELECTED = "border-3 border-ink bg-surface-muted px-4 font-extrabold";
const DISABLED =
  "cursor-not-allowed border border-dashed border-ink-muted px-4.5 text-ink-muted line-through";

export function OptionSelector({
  slug,
  groups,
}: {
  slug: string;
  groups: readonly OptionGroup[];
}) {
  return groups.map((group, index) => (
    <div
      key={group.name}
      role="group"
      aria-labelledby={`option-${index}`}
      className="mt-6"
    >
      <p id={`option-${index}`} className="mb-2 font-bold">
        {group.name}
      </p>
      <div className="flex flex-wrap gap-3">
        {group.choices.map((choice) => (
          <Choice key={choice.value} slug={slug} choice={choice} />
        ))}
      </div>
    </div>
  ));
}

// Cada opción es un enlace, así la selección funciona sin JavaScript.
function Choice({ slug, choice }: { slug: string; choice: OptionChoice }) {
  const { value, selected, target, soldOut } = choice;

  if (!target) {
    return (
      <span role="link" aria-disabled="true" className={`${CHIP} ${DISABLED}`}>
        {value}
      </span>
    );
  }

  return (
    // Al reemplazar, Atrás vuelve al listado en vez de repetir cada elección.
    <Link
      href={`/productos/${slug}?variante=${encodeURIComponent(target.id)}`}
      replace
      scroll={false}
      prefetch={false}
      aria-current={selected ? "true" : undefined}
      className={`${CHIP} ${selected ? SELECTED : IDLE}`}
    >
      {value}
      {soldOut ? (
        <>
          {" "}
          <span className="text-sm font-medium text-ink-muted">Sin stock</span>
        </>
      ) : null}
    </Link>
  );
}
