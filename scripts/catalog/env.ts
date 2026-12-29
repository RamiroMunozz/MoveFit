// Configuration for the local database tools. Error messages name variables,
// never their values.

import { existsSync } from "node:fs";
import postgres from "postgres";

export const UNREACHABLE_MESSAGE =
  "The local database is not running. Start Docker and run npm run db:start.";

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

/** The application file first, then the one only local tools read. */
export const ENV_FILES = [".env.local", ".env.tools.local"];

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

function isLocalUrl(value: string, protocols: readonly string[]): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return protocols.includes(protocol) && LOCAL_HOSTS.includes(hostname);
}

// A query string could redirect a database connection to another host. The
// driver does not treat "#" as the end of the host, so URL and the driver could
// disagree about where it connects.
function isLocalDatabaseUrl(value: string): boolean {
  return (
    !/[?#]/.test(value) && isLocalUrl(value, ["postgres:", "postgresql:"])
  );
}

function notLocal(name: (typeof NAMES)[number]): Error {
  return new Error(
    `${name} must point to the local machine (127.0.0.1, localhost or [::1]).`,
  );
}

/** Reads the four variables and refuses any target that is not this machine. */
export function readLocalEnv(
  source: Readonly<Record<string, string | undefined>>,
): LocalEnv {
  const missing = NAMES.filter((name) => !source[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}.`);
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

/**
 * Loads the local env files that exist, then reads the variables. A variable
 * already set in the process keeps its value.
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

// The server answered and refused: class 28 is authorization, 3D000 an unknown
// database. Any other failure means the database is not usable yet.
async function databaseRefusal(check: Promise<void>): Promise<string | null> {
  try {
    await check;
    return null;
  } catch (error) {
    const { name, code } = error as { name?: string; code?: string };
    if (name !== "PostgresError" || !/^(28...|3D000)$/.test(code ?? "")) {
      throw error;
    }
    return `The local database rejected the connection (code ${code}). Check SUPABASE_DB_URL.`;
  }
}

// 502 and 503 come from the gateway when a service behind it is down. The local
// gateway lets any key reach REST, so Storage is what tells a wrong key apart:
// it refuses one with 400, 401 or 403.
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
    if (response.status >= 500) throw new Error(`API status ${response.status}`);
    return response.status;
  };
  const [rest, storage] = await Promise.all([
    get("/rest/v1/"),
    get("/storage/v1/bucket"),
  ]);
  return [401, 403].includes(rest) || [400, 401, 403].includes(storage)
    ? "The local API rejected the key. Check SUPABASE_PUBLISHABLE_KEY."
    : null;
}

/**
 * Fails unless the database and the API both accept a request. A side that does
 * not answer gives UNREACHABLE_MESSAGE; a refusal names the variable to check.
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
