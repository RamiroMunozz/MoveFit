// Carga y eliminación de la demo local. Los dos comandos verifican el entorno
// antes de cambiar nada.

import { leerArchivoDemo } from "./archivo-demo";
import { assertReachable, type LocalEnv } from "./env";
import { borrarFotos, borrarFotosSinUso, subirFotosDemo } from "./imagenes";
import {
  assertSlugsLibresDeTienda,
  connect,
  loadDemo,
  removeDemo,
  type Sql,
} from "./store";

async function conBase<T>(
  env: LocalEnv,
  operacion: (sql: Sql) => Promise<T>,
): Promise<T> {
  const sql = connect(env.databaseUrl);
  try {
    return await operacion(sql);
  } finally {
    await sql.end();
  }
}

/**
 * Valida el archivo completo antes de escribir nada. Si algo falla antes de
 * confirmar, quedan las filas y los archivos anteriores. Devuelve las
 * advertencias.
 */
export async function cargarDemo(
  env: LocalEnv,
  ruta: string,
): Promise<string[]> {
  await assertReachable(env);
  const { catalogo, fotos } = await leerArchivoDemo(ruta);
  return conBase(env, async (sql) => {
    await assertSlugsLibresDeTienda(sql, catalogo);
    const nuevas: string[] = [];
    let avisos: string[];
    try {
      await subirFotosDemo(env, fotos, nuevas);
      avisos = await loadDemo(sql, catalogo);
    } catch (error) {
      await borrarFotos(env, nuevas);
      throw error;
    }
    // Después de confirmar: el catálogo ya es correcto aunque esto falle.
    await borrarFotosSinUso(env, sql);
    return avisos;
  });
}

export async function eliminarDemo(env: LocalEnv): Promise<void> {
  await assertReachable(env);
  await conBase(env, async (sql) => {
    await removeDemo(sql);
    await borrarFotosSinUso(env, sql);
  });
}
