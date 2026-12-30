// El reinicio protegido de la base de datos local. Un reinicio borra todo, así
// que antes se verifica que no haya datos ingresados a mano.

import type { LocalEnv } from "./env";
import { connect, handEnteredNames, type Queryable } from "./store";

const DELETE_FLAG = "--borrar-datos-store";

/** La base que reinicia la CLI: el puerto de supabase/config.jsonc. */
const STACK_PORT = "54322";
const STACK_DATABASE = "/postgres";

export type EstadoReinicio =
  | { readonly tipo: "sin-datos-store" }
  | { readonly tipo: "datos-store"; readonly nombres: readonly string[] }
  | { readonly tipo: "sin-tablas" }
  | { readonly tipo: "desconocido" };

export type DecisionReinicio =
  | { readonly reinicia: true }
  | { readonly reinicia: false; readonly mensaje: string };

/** La tabla de reinicio de la Decisión 7 del diseño. */
export function decidirReinicio(
  estado: EstadoReinicio,
  borrarDatosStore: boolean,
): DecisionReinicio {
  if (borrarDatosStore) return { reinicia: true };
  switch (estado.tipo) {
    case "sin-datos-store":
    case "sin-tablas":
      return { reinicia: true };
    case "datos-store":
      return {
        reinicia: false,
        mensaje:
          `Se encontraron datos ingresados a mano: ${estado.nombres.join(", ")}. ` +
          "El reinicio borra todo, así que no se reinició nada. Consérvelos o, " +
          "si realmente quiere borrarlos, ejecute " +
          `npm run db:reset -- ${DELETE_FLAG}.`,
      };
    case "desconocido":
      return {
        reinicia: false,
        mensaje:
          "No se pudo descartar que haya datos ingresados a mano, así que no " +
          "se reinició nada. Revise que la base de datos esté en ejecución " +
          "(npm run db:start) y que SUPABASE_DB_URL sea la del entorno local. " +
          `Para reiniciar sin esa verificación: npm run db:reset -- ${DELETE_FLAG}.`,
      };
  }
}

export async function estadoDelCatalogo(
  sql: Queryable,
): Promise<EstadoReinicio> {
  const [tables] = await sql`
    select to_regclass('public.products') is null
      and to_regclass('public.categories') is null as missing`;
  if (tables?.missing) return { tipo: "sin-tablas" };
  const nombres = await handEnteredNames(sql);
  return nombres.length > 0
    ? { tipo: "datos-store", nombres }
    : { tipo: "sin-datos-store" };
}

/**
 * Solo lee. Ante cualquier duda, el estado es "desconocido". El puerto cambia
 * solo en las pruebas, que leen la base de su propio entorno.
 */
export async function leerEstadoReinicio(
  { databaseUrl }: LocalEnv,
  { puerto = STACK_PORT } = {},
): Promise<EstadoReinicio> {
  const { port, pathname } = new URL(databaseUrl);
  if (port !== puerto || pathname !== STACK_DATABASE) {
    return { tipo: "desconocido" };
  }
  const sql = connect(databaseUrl);
  try {
    return await estadoDelCatalogo(sql);
  } catch {
    return { tipo: "desconocido" };
  } finally {
    await sql.end();
  }
}

/** Repite la operación hasta que tiene éxito o se cumple el plazo. */
export async function esperarHasta(
  operacion: () => Promise<void>,
  { limiteMs = 60_000, pausaMs = 2_000 } = {},
): Promise<void> {
  const limite = Date.now() + limiteMs;
  for (;;) {
    try {
      return await operacion();
    } catch (error) {
      if (Date.now() + pausaMs > limite) throw error;
      await new Promise((resolve) => setTimeout(resolve, pausaMs));
    }
  }
}

export interface DependenciasReinicio {
  /** Falla si algún destino no es este equipo. */
  readonly cargarEntorno: () => LocalEnv;
  readonly leerEstado: (env: LocalEnv) => Promise<EstadoReinicio>;
  readonly ejecutarReinicio: () => Promise<void>;
  readonly cargarCatalogo: (env: LocalEnv) => Promise<void>;
}

export async function reiniciar(
  args: readonly string[],
  {
    cargarEntorno,
    leerEstado,
    ejecutarReinicio,
    cargarCatalogo,
  }: DependenciasReinicio,
): Promise<void> {
  if (args.length > 1 || (args.length === 1 && args[0] !== DELETE_FLAG)) {
    throw new Error(`Uso: npm run db:reset [-- ${DELETE_FLAG}]`);
  }
  const borrarDatosStore = args.length === 1;
  const env = cargarEntorno();
  if (!borrarDatosStore) {
    const decision = decidirReinicio(await leerEstado(env), false);
    if (!decision.reinicia) throw new Error(decision.mensaje);
  }
  await ejecutarReinicio();
  await cargarCatalogo(env);
}
