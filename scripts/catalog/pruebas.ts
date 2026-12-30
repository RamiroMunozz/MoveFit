// Preparación de la base de datos para las pruebas que la modifican. Solo escribe
// en el entorno de pruebas: comprueba el destino aquí y, antes de borrar,
// replaceCatalog comprueba la marca.

import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogSeed } from "@/domain/catalog/record";
import {
  assertReachable,
  leerEntornoDePruebas,
  UNREACHABLE_MESSAGE,
  type LocalEnv,
} from "./env";
import { subirImagenesMuestra } from "./imagenes";
import { connect, replaceCatalog } from "./store";

export const PRUEBAS_DETENIDAS =
  "El entorno de pruebas no está en ejecución. Inicie Docker y ejecute " +
  "npm run pruebas:iniciar.";

async function escribir(env: LocalEnv, seed: CatalogSeed): Promise<void> {
  const sql = connect(env.databaseUrl);
  try {
    await replaceCatalog(sql, seed);
  } finally {
    await sql.end();
  }
  // Después del control de la marca, que se niega sin cambiar nada.
  await subirImagenesMuestra(env, seed);
}

/**
 * Verifica que el destino sea el entorno de pruebas y deja solo el seed inicial.
 * Devuelve la función que restaura el catálogo ficticio.
 */
export async function prepararPruebas(
  inicial: CatalogSeed,
): Promise<() => Promise<void>> {
  try {
    const env = leerEntornoDePruebas();
    await assertReachable(env);
    await escribir(env, inicial);
    return () => escribir(env, sampleCatalog);
  } catch (error) {
    // Solo el mensaje: un error del cliente puede repetir un valor configurado.
    const { message } = error as Error;
    throw new Error(
      message === UNREACHABLE_MESSAGE ? PRUEBAS_DETENIDAS : message,
    );
  }
}
