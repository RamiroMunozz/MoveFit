/**
 * Resultado de una operación que puede rechazarse por una regla de negocio. Los
 * fallos de infraestructura no se representan aquí: se lanzan.
 */
export type Resultado<T, E> =
  | { readonly ok: true; readonly valor: T }
  | { readonly ok: false; readonly error: E };
