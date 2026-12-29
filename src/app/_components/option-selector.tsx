import Link from "next/link";
import type { OptionChoice, OptionGroup } from "@/domain/catalog/selection";

// States differ by border width and style, weight and text, not by color alone.
// The horizontal padding makes up for the border, so selecting moves nothing.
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

// Each choice is a link, so selecting works without JavaScript.
function Choice({ slug, choice }: { slug: string; choice: OptionChoice }) {
  const { value, selected, target } = choice;

  if (!target) {
    return (
      <span role="link" aria-disabled="true" className={`${CHIP} ${DISABLED}`}>
        {value}
      </span>
    );
  }

  return (
    // Replacing keeps Back on the listing instead of replaying each choice.
    <Link
      href={`/productos/${slug}?variante=${encodeURIComponent(target.id)}`}
      replace
      scroll={false}
      prefetch={false}
      aria-current={selected ? "true" : undefined}
      className={`${CHIP} ${selected ? SELECTED : IDLE}`}
    >
      {value}
      {target.availability === "out-of-stock" ? (
        <>
          {" "}
          <span className="text-sm font-medium text-ink-muted">Sin stock</span>
        </>
      ) : null}
    </Link>
  );
}
