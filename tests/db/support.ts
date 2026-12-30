import { leerEntornoDePruebas } from "../../scripts/catalog/env";
import { connect as connectTo, type Sql } from "../../scripts/catalog/store";

export type { Sql };

// Antes de que un archivo de prueba pueda abrir una conexión.
export const env = leerEntornoDePruebas();

/** Conexión directa y privilegiada que omite permisos y seguridad por filas. */
export function connect() {
  return connectTo(env.databaseUrl);
}

/**
 * Privilegios efectivos de un rol sobre las tablas de public, incluidos los
 * heredados de PUBLIC.
 */
export async function privilegios(sql: Sql, role: string): Promise<string[]> {
  const rows = await sql`
    with relations as (
      select c.oid, c.relname, c.relkind from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S')
    )
    select privilege || ' ' || r.relname || '.' || a.attname as granted
    from relations r
    join pg_attribute a
      on a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES'])
      as privilege
    where r.relkind <> 'S'
      and has_column_privilege(${role}, r.oid, a.attnum, privilege)
    union all
    -- Privilegios que solo existen para una tabla completa.
    select privilege || ' ' || r.relname
    from relations r
    cross join unnest(array['DELETE', 'TRUNCATE', 'TRIGGER', 'MAINTAIN'])
      as privilege
    where r.relkind <> 'S' and has_table_privilege(${role}, r.oid, privilege)
    union all
    select privilege || ' ' || r.relname
    from relations r
    cross join unnest(array['USAGE', 'SELECT', 'UPDATE']) as privilege
    where r.relkind = 'S'
      and has_sequence_privilege(${role}, r.oid, privilege)`;
  return rows.map((row) => row.granted as string).sort();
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
