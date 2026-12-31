/**
 * La dirección web de un nombre: minúsculas, números y guiones, sin acentos. Se
 * genera al crear y no cambia. Que sea única lo resuelve la base, que agrega
 * "-2", "-3"… si ya está ocupada.
 */
export function slugDesde(
  nombre: string,
  respaldo: "producto" | "categoria" = "producto",
): string {
  const slug = nombre
    // Separa cada acento de su letra para poder quitarlo.
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || respaldo;
}
