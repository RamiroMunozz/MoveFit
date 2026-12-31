import type { ProductStatus } from "@/domain/catalog/record";

const ESTADOS: Record<ProductStatus, { nombre: string; color: string }> = {
  draft: { nombre: "Borrador", color: "bg-warning-surface text-warning" },
  published: { nombre: "Publicado", color: "bg-ok-surface text-ok" },
  archived: { nombre: "Archivado", color: "bg-selected text-ink-muted" },
};

export function Estado({ estado }: { estado: ProductStatus }) {
  const { nombre, color } = ESTADOS[estado];
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${color}`}
    >
      {nombre}
    </span>
  );
}
