import { leerEntornoDePruebas } from "../../scripts/catalog/env";
import { connect as connectTo, type Sql } from "../../scripts/catalog/store";

export type { Sql };

// Antes de que un archivo de prueba pueda abrir una conexión.
export const env = leerEntornoDePruebas();

/** Conexión directa y privilegiada que omite permisos y seguridad por filas. */
export function connect() {
  return connectTo(env.databaseUrl);
}

/** Borra las filas que crean estas pruebas, incluso las de una ejecución cortada. */
export async function removeFixtures(sql: Sql): Promise<void> {
  await sql`delete from public.products where name like 'Test fixture%'`;
  await sql`delete from public.categories where name like 'Test fixture%'`;
  // Sin la migración de marcas todavía no hay tabla que limpiar.
  const [marcas] = await sql`select to_regclass('public.marcas') as tabla`;
  if (marcas?.tabla) {
    await sql`delete from public.marcas where nombre ilike 'Test fixture%'`;
  }
}
