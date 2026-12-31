// La forma de lo que envía el editor. Los mensajes por campo los pone el dominio.
import { z } from "zod";

// Más que cualquier texto real; solo evita pedidos desmedidos.
const texto = z.string().max(200);
const id = z.uuid();

export const EntradaDeProducto = z.strictObject({
  id,
  /** Null en un alta. */
  version: z.int().positive().nullable(),
  nombre: texto,
  descripcion: z.string().max(5_000),
  categoriaId: id.nullable(),
  subcategoriaId: id.nullable(),
  marcaId: id.nullable(),
  precio: texto,
  costo: texto,
  stock: texto,
});

export type EntradaDeProducto = z.infer<typeof EntradaDeProducto>;

/** Publicar, archivar o restaurar como borrador. */
export const CambioDeEstado = z.strictObject({
  id,
  version: z.int().positive(),
  estado: z.enum(["draft", "published", "archived"]),
});
