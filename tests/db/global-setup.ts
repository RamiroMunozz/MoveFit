import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogSeed } from "@/domain/catalog/record";
import {
  assertReachable,
  loadLocalEnv,
  type LocalEnv,
} from "../../scripts/catalog/env";
import { connect, replaceCatalog } from "../../scripts/catalog/store";

async function write(env: LocalEnv, seed: CatalogSeed): Promise<void> {
  const sql = connect(env.databaseUrl);
  try {
    await replaceCatalog(sql, seed);
  } finally {
    await sql.end();
  }
}

// Database tests fail here, never skip, when the local stack is not usable or
// holds data they must not clear. They start with no products, and the fictional
// catalog is restored afterwards.
export default async function setup(): Promise<() => Promise<void>> {
  try {
    const env = loadLocalEnv();
    await assertReachable(env);
    await write(env, { ...sampleCatalog, products: [] });
    return () => write(env, sampleCatalog);
  } catch (error) {
    // Only the message: an underlying client error can repeat a configured value.
    throw new Error((error as Error).message);
  }
}
