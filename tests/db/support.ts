import { loadLocalEnv } from "../../scripts/catalog/env";
import { connect as connectTo, type Sql } from "../../scripts/catalog/store";

export type { Sql };

export const env = loadLocalEnv();

/** A direct, privileged connection that bypasses grants and row-level security. */
export function connect() {
  return connectTo(env.databaseUrl);
}

/** Removes the rows these tests create, including those of a killed run. */
export async function removeFixtures(sql: Sql): Promise<void> {
  await sql`delete from public.products where name like 'Test fixture%'`;
  await sql`delete from public.categories where name like 'Test fixture%'`;
}
