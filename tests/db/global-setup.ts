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

// Las pruebas de base de datos fallan aquí, nunca se omiten, si el entorno local
// no sirve o tiene datos que no deben borrar. Empiezan sin productos y después
// se restaura el catálogo ficticio.
export default async function setup(): Promise<() => Promise<void>> {
  try {
    const env = loadLocalEnv();
    await assertReachable(env);
    await write(env, { ...sampleCatalog, products: [] });
    return () => write(env, sampleCatalog);
  } catch (error) {
    // Solo el mensaje: un error del cliente puede repetir un valor configurado.
    throw new Error((error as Error).message);
  }
}
