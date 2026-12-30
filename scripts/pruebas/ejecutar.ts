// Ejecuta las pruebas de base de datos o las de extremo a extremo contra el
// entorno de pruebas: pide sus claves a la CLI, las pone en el proceso y lanza
// las herramientas. No lee ni escribe archivos env. Se ejecuta con tsx.

import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { leerEntornoDePruebas } from "../catalog/env";
import { PRUEBAS_DETENIDAS } from "../catalog/pruebas";
import { sinVariablesSupabase } from "./entorno";

/** Programas de Node y sus argumentos, fijos; se ejecutan en este orden. */
const PRUEBAS: Readonly<Record<string, readonly (readonly string[])[]>> = {
  db: [
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "--config",
      "vitest.db.config.mts",
    ],
  ],
  e2e: [
    ["node_modules/next/dist/bin/next", "build"],
    ["node_modules/@playwright/test/cli.js", "test"],
  ],
};

export interface EstadoCli {
  readonly status: number | null;
  readonly salida: string;
}

// La salida contiene las claves, así que se captura y nunca se muestra; la de
// errores se descarta por el mismo motivo.
function leerEstado(): EstadoCli {
  const { status, stdout } = spawnSync(
    process.execPath,
    [
      "node_modules/supabase/dist/supabase.js",
      "status",
      "--output-format",
      "json",
      "--workdir",
      ".pruebas",
      "--agent",
      "no",
    ],
    {
      stdio: ["ignore", "pipe", "ignore"],
      env: sinVariablesSupabase(),
      encoding: "utf8",
    },
  );
  return { status, salida: stdout ?? "" };
}

/** Las cuatro variables del entorno en ejecución. */
function variables({ status, salida }: EstadoCli): Record<string, string> {
  let estado: Record<string, unknown> = {};
  try {
    if (status === 0) estado = JSON.parse(salida);
  } catch {
    // Sin mensaje propio: el del analizador repetiría parte de la salida.
  }
  const leidas = {
    SUPABASE_URL: estado.API_URL,
    SUPABASE_PUBLISHABLE_KEY: estado.PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: estado.SECRET_KEY,
    SUPABASE_DB_URL: estado.DB_URL,
  };
  if (Object.values(leidas).some((valor) => typeof valor !== "string")) {
    throw new Error(PRUEBAS_DETENIDAS);
  }
  return leidas as Record<string, string>;
}

/** Ejecuta un programa sin shell, mostrando su salida, y devuelve su código. */
export function lanzar(
  programa: string,
  argumentos: readonly string[],
  env: NodeJS.ProcessEnv,
): number {
  const { status } = spawnSync(programa, argumentos, { stdio: "inherit", env });
  return status ?? 1;
}

export interface Dependencias {
  readonly leerEstado: () => EstadoCli;
  readonly lanzar: typeof lanzar;
}

/** Devuelve el código de salida del primer proceso que falla, o 0. */
export function principal(
  argumentos: readonly string[],
  dependencias: Dependencias = { leerEstado, lanzar },
): number {
  const [cuales = ""] = argumentos;
  if (argumentos.length !== 1 || !Object.hasOwn(PRUEBAS, cuales)) {
    throw new Error("Uso: ejecutar.ts db | e2e");
  }
  const propias = variables(dependencias.leerEstado());
  // Antes de lanzar nada: el estado podría ser el de otro proyecto.
  leerEntornoDePruebas(propias);
  const env = { ...sinVariablesSupabase(), ...propias };

  for (const comando of PRUEBAS[cuales]!) {
    const codigo = dependencias.lanzar(process.execPath, comando, env);
    if (codigo !== 0) return codigo;
  }
  return 0;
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
