// Preparación de la base de datos para las pruebas que la modifican.

import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogSeed } from "@/domain/catalog/record";
import { assertReachable, loadLocalEnv, type LocalEnv } from "./env";
import { subirImagenesMuestra } from "./imagenes";
import { connect, replaceCatalog } from "./store";

async function escribir(env: LocalEnv, seed: CatalogSeed): Promise<void> {
  const sql = connect(env.databaseUrl);
  try {
    await replaceCatalog(sql, seed);
  } finally {
    await sql.end();
  }
  // Después de la guarda, que se niega sin cambiar nada.
  await subirImagenesMuestra(env, seed);
}

/**
 * Verifica el entorno, se niega ante datos que no sean descartables y deja solo
 * el seed inicial. Devuelve la función que restaura el catálogo ficticio.
 */
export async function prepararPruebas(
  inicial: CatalogSeed,
): Promise<() => Promise<void>> {
  try {
    const env = loadLocalEnv();
    await assertReachable(env);
    await escribir(env, inicial);
    return () => escribir(env, sampleCatalog);
  } catch (error) {
    // Solo el mensaje: un error del cliente puede repetir un valor configurado.
    throw new Error((error as Error).message);
  }
}
