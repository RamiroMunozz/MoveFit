// La selección de la página de producto vive en su URL: la variante y la imagen.

export function hrefProducto(
  slug: string,
  { variante, imagen }: { variante?: string; imagen?: number },
): string {
  const query = new URLSearchParams();
  if (variante !== undefined) query.set("variante", variante);
  if (imagen !== undefined) query.set("imagen", String(imagen));
  const texto = query.toString();

  return `/productos/${slug}${texto && `?${texto}`}`;
}

/**
 * La posición, desde 1, que pide el parámetro "imagen". Undefined cuando falta,
 * no es una de las posiciones o llega repetido: se muestra la primera.
 */
export function imagenElegida(
  valor: string | readonly string[] | undefined,
  total: number,
): number | undefined {
  if (typeof valor !== "string" || !/^[1-9]\d*$/.test(valor)) return undefined;
  const posicion = Number(valor);

  return posicion <= total ? posicion : undefined;
}
