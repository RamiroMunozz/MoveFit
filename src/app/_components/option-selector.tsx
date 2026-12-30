import Link from "next/link";
import type { OptionChoice, OptionGroup } from "@/domain/catalog/selection";
import { CHIP, IDLE, SELECTED } from "./chip";
import { hrefProducto } from "./href-producto";

const DISABLED =
  "cursor-not-allowed border border-dashed border-ink-muted px-4.5 text-ink-muted line-through";

export function OptionSelector({
  slug,
  groups,
  imagen,
}: {
  slug: string;
  groups: readonly OptionGroup[];
  /** La imagen elegida, que cambiar de opción conserva. */
  imagen?: number;
}) {
  return groups.map((group, index) => (
    <div
      key={group.name}
      role="group"
      aria-labelledby={`option-${index}`}
      className="mt-6"
    >
      <p id={`option-${index}`} className="mb-2 font-semibold">
        {group.name}
      </p>
      <div className="flex flex-wrap gap-2">
        {group.choices.map((choice) => (
          <Choice
            key={choice.value}
            slug={slug}
            choice={choice}
            imagen={imagen}
          />
        ))}
      </div>
    </div>
  ));
}

// Cada opción es un enlace, así la selección funciona sin JavaScript.
function Choice({
  slug,
  choice,
  imagen,
}: {
  slug: string;
  choice: OptionChoice;
  imagen?: number;
}) {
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
      href={hrefProducto(slug, { variante: target.id, imagen })}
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
          <span
            className={`text-sm font-medium ${selected ? "" : "text-ink-muted"}`}
          >
            Sin stock
          </span>
        </>
      ) : null}
    </Link>
  );
}
