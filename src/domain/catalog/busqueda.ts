// La búsqueda de productos por nombre. La consulta es un valor: se compara como
// texto, así que ningún carácter actúa como comodín ni como expresión.

/** Sin mayúsculas, acentos ni espacios de más. */
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Los productos cuyo nombre contiene lo escrito, en el orden recibido. Con una
 * consulta vacía, todos.
 */
export function filtrarPorNombre<T extends { readonly nombre: string }>(
  productos: readonly T[],
  consulta: string,
): readonly T[] {
  const buscado = normalizar(consulta);
  return productos.filter(({ nombre }) => normalizar(nombre).includes(buscado));
}
