import { loadLocalEnv } from "../../scripts/catalog/env";
import { connect as connectTo, type Sql } from "../../scripts/catalog/store";

export type { Sql };

export const env = loadLocalEnv();

/** Conexión directa y privilegiada que omite permisos y seguridad por filas. */
export function connect() {
  return connectTo(env.databaseUrl);
}

/** Borra las filas que crean estas pruebas, incluso las de una ejecución cortada. */
export async function removeFixtures(sql: Sql): Promise<void> {
  await sql`delete from public.products where name like 'Test fixture%'`;
  await sql`delete from public.categories where name like 'Test fixture%'`;
}
