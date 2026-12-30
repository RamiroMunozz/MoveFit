// Genera, inicia y detiene el entorno de pruebas: un segundo proyecto local de
// Supabase en .pruebas/, con el mismo esquema, puertos propios y sus datos
// aparte. Se ejecuta con tsx.

import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const DESTINO = ".pruebas";
const PROYECTO = "MoveFit-pruebas";

/** Los puertos que declara supabase/config.jsonc; cada 543xx pasa a 553xx. */
const PUERTOS = [
  ["port", 54321],
  ["port", 54322],
  ["shadow_port", 54320],
  ["port", 54329],
  ["port", 54323],
  ["port", 54324],
  ["port", 54327],
] as const;

// Su versión es anterior a la de toda migración real. Así una migración nueva
// queda después de la última aplicada y "migration up" la acepta.
const MIGRACION_MARCA = "20000101000000_entorno_pruebas.sql";

const SQL_MARCA = `-- Solo existe en el entorno de pruebas. Las pruebas borran datos únicamente si
-- encuentran esta marca.
create schema entorno_pruebas;
create table entorno_pruebas.marca (
  creada_en timestamptz not null default now()
);
`;

// Un reemplazo que no encuentra lo esperado dejaría las pruebas apuntando al
// entorno de desarrollo, así que detiene la generación.
function reemplazar(config: string, esperado: string, nuevo: string): string {
  const partes = config.split(esperado);
  if (partes.length !== 2) {
    throw new Error(
      `Se esperaba ${esperado} una sola vez en supabase/config.jsonc.`,
    );
  }
  return partes.join(nuevo);
}

export function configuracionDePruebas(config: string): string {
  let derivada = reemplazar(
    config,
    '"project_id": "MoveFit"',
    `"project_id": "${PROYECTO}"`,
  );
  for (const [clave, puerto] of PUERTOS) {
    derivada = reemplazar(
      derivada,
      `"${clave}": ${puerto}`,
      `"${clave}": ${puerto + 1000}`,
    );
  }
  const sobrante = /^(?!\s*\/\/).*port": (543\d\d)/m.exec(derivada);
  if (sobrante) {
    throw new Error(
      `supabase/config.jsonc declara el puerto ${sobrante[1]}, que la ` +
        "generación del entorno de pruebas no sabe cambiar.",
    );
  }
  return derivada;
}

/** Actualiza la copia sin borrar el estado que la CLI guarda junto a ella. */
export function generarEntorno({
  origen = "supabase",
  destino = DESTINO,
} = {}): void {
  // Primero: si la configuración no sirve, no se escribe nada.
  const config = configuracionDePruebas(
    readFileSync(join(origen, "config.jsonc"), "utf8"),
  );
  const carpeta = join(destino, "supabase");
  const migraciones = join(carpeta, "migrations");
  rmSync(migraciones, { recursive: true, force: true });
  mkdirSync(migraciones, { recursive: true });
  cpSync(join(origen, "migrations"), migraciones, { recursive: true });
  writeFileSync(join(migraciones, MIGRACION_MARCA), SQL_MARCA);
  writeFileSync(join(carpeta, "config.jsonc"), config);
}

/**
 * Las variables del proceso sin las SUPABASE_, que la CLI antepone a la
 * configuración generada.
 */
export function sinVariablesSupabase(): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([nombre]) => !nombre.toUpperCase().startsWith("SUPABASE_"),
    ),
  ) as NodeJS.ProcessEnv;
}

/**
 * Ejecuta un programa sin shell y devuelve su código de salida. La salida
 * normal se descarta porque la CLI imprime allí las claves; el avance y los
 * errores van por la salida de errores.
 */
export function lanzar(
  programa: string,
  argumentos: readonly string[],
): number {
  const { status } = spawnSync(programa, argumentos, {
    stdio: ["ignore", "ignore", "inherit"],
    env: sinVariablesSupabase(),
  });
  return status ?? 1;
}

export interface Dependencias {
  readonly generar: () => void;
  readonly lanzar: typeof lanzar;
}

/** Devuelve el código de salida del primer proceso que falla, o 0. */
export function principal(
  [accion, ...resto]: readonly string[],
  dependencias: Dependencias = { generar: generarEntorno, lanzar },
): number {
  if ((accion !== "iniciar" && accion !== "detener") || resto.length > 0) {
    throw new Error("Uso: entorno.ts iniciar | detener");
  }
  const cli = (...argumentos: string[]) =>
    dependencias.lanzar(process.execPath, [
      "node_modules/supabase/dist/supabase.js",
      ...argumentos,
    ]);

  // Se nombra el proyecto, así que nunca alcanza los datos de desarrollo. Los
  // datos de pruebas son descartables: cada inicio parte de cero.
  if (accion === "detener") {
    return cli("stop", "--project-id", PROYECTO, "--no-backup");
  }

  dependencias.generar();
  // "--agent no" hace que la CLI escriba sus errores en la salida de errores
  // también cuando la ejecuta un agente; si no, se perderían con la salida
  // normal.
  const enPruebas = (...argumentos: string[]) =>
    cli(...argumentos, "--workdir", DESTINO, "--agent", "no");
  const inicio = enPruebas("start");
  // Con el entorno ya en ejecución, "start" no aplica migraciones nuevas.
  return inicio !== 0 ? inicio : enPruebas("migration", "up");
}

// Las pruebas importan este módulo sin ejecutar ningún comando.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    process.exitCode = principal(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
