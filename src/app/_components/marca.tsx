// Sin marca no se muestra nada, para no dejar una etiqueta ni un hueco vacíos.
export function Marca({
  marca,
  className,
}: {
  marca: string | null;
  className: string;
}) {
  if (marca === null) return null;

  return (
    <p className={`font-medium text-ink-muted ${className}`}>
      {/* El nombre solo se entiende en la vista; los lectores oyen qué es. */}
      <span className="sr-only">Marca: </span>
      {marca}
    </p>
  );
}
