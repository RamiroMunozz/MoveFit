// Configuración de las herramientas de la base de datos local. Los errores
// nombran las variables, nunca sus valores.

import { existsSync } from "node:fs";
import postgres from "postgres";

export const UNREACHABLE_MESSAGE =
  "La base de datos local no está en ejecución. Inicie Docker y ejecute npm run db:start.";

const TIMEOUT_SECONDS = 5;

export interface LocalEnv {
  readonly supabaseUrl: string;
  readonly publishableKey: string;
  readonly secretKey: string;
  readonly databaseUrl: string;
}

const NAMES = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_DB_URL",
] as const;

/** Primero el archivo de la aplicación; luego el de las herramientas locales. */
export const ENV_FILES = [".env.local", ".env.tools.local"];

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

function isLocalUrl(value: string, protocols: readonly string[]): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return protocols.includes(protocol) && LOCAL_HOSTS.includes(hostname);
}

// Una cadena de consulta podría redirigir la conexión a otro host. El driver no
// trata "#" como fin del host, así que URL y el driver podrían discrepar sobre
// adónde se conecta.
function isLocalDatabaseUrl(value: string): boolean {
  return (
    !/[?#]/.test(value) && isLocalUrl(value, ["postgres:", "postgresql:"])
  );
}

function notLocal(name: (typeof NAMES)[number]): Error {
  return new Error(
    `${name} debe apuntar al equipo local (127.0.0.1, localhost o [::1]).`,
  );
}

/** Lee las cuatro variables y rechaza cualquier destino que no sea este equipo. */
export function readLocalEnv(
  source: Readonly<Record<string, string | undefined>>,
): LocalEnv {
  const missing = NAMES.filter((name) => !source[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`Faltan variables de entorno: ${missing.join(", ")}.`);
  }
  const env: LocalEnv = {
    supabaseUrl: source.SUPABASE_URL!,
    publishableKey: source.SUPABASE_PUBLISHABLE_KEY!,
    secretKey: source.SUPABASE_SECRET_KEY!,
    databaseUrl: source.SUPABASE_DB_URL!,
  };

  if (!isLocalUrl(env.supabaseUrl, ["http:", "https:"])) {
    throw notLocal("SUPABASE_URL");
  }
  if (!isLocalDatabaseUrl(env.databaseUrl)) {
    throw notLocal("SUPABASE_DB_URL");
  }
  return env;
}

/** Los puertos del entorno de pruebas, que genera scripts/pruebas/entorno.ts. */
export const PUERTOS_DE_PRUEBAS = { api: "55321", base: "55322" } as const;

/**
 * Como readLocalEnv, pero rechaza todo destino que no sea el entorno de pruebas.
 * No lee archivos env: las variables las pone el ejecutor en el proceso, así
 * unas pruebas lanzadas sin él no pueden caer en la base de desarrollo.
 */
export function leerEntornoDePruebas(
  source: Readonly<Record<string, string | undefined>> = process.env,
): LocalEnv {
  let env: LocalEnv;
  try {
    env = readLocalEnv(source);
  } catch (error) {
    throw new Error(
      `${(error as Error).message} Las pruebas se ejecutan con npm run ` +
        "test:db o npm run test:e2e.",
    );
  }
  const destinos = [
    ["SUPABASE_URL", env.supabaseUrl, PUERTOS_DE_PRUEBAS.api],
    ["SUPABASE_DB_URL", env.databaseUrl, PUERTOS_DE_PRUEBAS.base],
  ] as const;
  for (const [nombre, valor, puerto] of destinos) {
    if (new URL(valor).port !== puerto) {
      throw new Error(
        `${nombre} debe apuntar al entorno de pruebas (puerto ${puerto}), ` +
          "así que no se escribió nada.",
      );
    }
  }
  return env;
}

/**
 * Carga los archivos env locales que existan y luego lee las variables. Una
 * variable ya definida en el proceso conserva su valor.
 */
export function loadLocalEnv(files: readonly string[] = ENV_FILES): LocalEnv {
  for (const file of files) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
  return readLocalEnv(process.env);
}

async function pingDatabase({ databaseUrl }: LocalEnv): Promise<void> {
  const sql = postgres(databaseUrl, {
    max: 1,
    connect_timeout: TIMEOUT_SECONDS,
  });
  try {
    await sql`select 1`;
  } finally {
    await sql.end({ timeout: TIMEOUT_SECONDS });
  }
}

// El servidor respondió y rechazó: la clase 28 es de autorización y 3D000, una
// base desconocida. Cualquier otro fallo indica que aún no está disponible.
async function databaseRefusal(check: Promise<void>): Promise<string | null> {
  try {
    await check;
    return null;
  } catch (error) {
    const { name, code } = error as { name?: string; code?: string };
    if (name !== "PostgresError" || !/^(28...|3D000)$/.test(code ?? "")) {
      throw error;
    }
    return `La base de datos local rechazó la conexión (código ${code}). Revise SUPABASE_DB_URL.`;
  }
}

// El gateway responde 502 y 503 cuando un servicio detrás está caído. El local
// deja que cualquier clave llegue a REST, así que Storage es quien detecta una
// clave incorrecta: la rechaza con 400, 401 o 403.
async function apiRefusal({
  supabaseUrl,
  publishableKey,
}: LocalEnv): Promise<string | null> {
  const get = async (path: string) => {
    const response = await fetch(new URL(path, supabaseUrl), {
      headers: { apikey: publishableKey },
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_SECONDS * 1000),
    });
    // Sin descartar el cuerpo, la conexión sigue abierta y el proceso no termina.
    await response.body?.cancel();
    if (response.status >= 500) throw new Error(`Estado ${response.status} de la API`);
    return response.status;
  };
  const [rest, storage] = await Promise.all([
    get("/rest/v1/"),
    get("/storage/v1/bucket"),
  ]);
  return [401, 403].includes(rest) || [400, 401, 403].includes(storage)
    ? "La API local rechazó la clave. Revise SUPABASE_PUBLISHABLE_KEY."
    : null;
}

/**
 * Falla salvo que la base de datos y la API acepten una solicitud. Si una no
 * responde, da UNREACHABLE_MESSAGE; un rechazo nombra la variable a revisar.
 */
export async function assertReachable(
  env: LocalEnv,
  { checkDatabase = pingDatabase } = {},
): Promise<void> {
  let refusals: (string | null)[];
  try {
    refusals = await Promise.all([
      databaseRefusal(checkDatabase(env)),
      apiRefusal(env),
    ]);
  } catch (cause) {
    throw new Error(UNREACHABLE_MESSAGE, { cause });
  }
  const refused = refusals.filter((message) => message !== null);
  if (refused.length > 0) throw new Error(refused.join(" "));
}
