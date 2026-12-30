import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  assertReachable,
  ENV_FILES,
  leerEntornoDePruebas,
  loadLocalEnv,
  readLocalEnv,
  UNREACHABLE_MESSAGE,
} from "../../scripts/catalog/env";

// Valores ficticios; nada aquí llega a un servicio real.
const VALID = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
  SUPABASE_SECRET_KEY: "test-secret-key",
  SUPABASE_DB_URL: "postgresql://tester:test-password@127.0.0.1:54322/postgres",
};

function errorMessage(source: Record<string, string | undefined>): string {
  try {
    readLocalEnv(source);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("Se esperaba que readLocalEnv lanzara un error.");
}

describe("readLocalEnv", () => {
  it("devuelve los cuatro valores", () => {
    expect(readLocalEnv(VALID)).toEqual({
      supabaseUrl: "http://127.0.0.1:54321",
      publishableKey: "test-publishable-key",
      secretKey: "test-secret-key",
      databaseUrl: VALID.SUPABASE_DB_URL,
    });
  });

  it.each(["127.0.0.1", "localhost", "[::1]"])("acepta el host %s", (host) => {
    const env = readLocalEnv({
      ...VALID,
      SUPABASE_URL: `http://${host}:54321`,
      SUPABASE_DB_URL: `postgres://tester:pw@${host}:54322/postgres`,
    });

    expect(env.supabaseUrl).toBe(`http://${host}:54321`);
    expect(env.databaseUrl).toBe(`postgres://tester:pw@${host}:54322/postgres`);
  });

  it.each([
    ["SUPABASE_URL", "https://project.supabase.co"],
    ["SUPABASE_URL", "http://127.0.0.1.example.com:54321"],
    ["SUPABASE_URL", "http://localhost@example.com"],
    ["SUPABASE_URL", "ftp://127.0.0.1"],
    ["SUPABASE_URL", "not a url"],
    ["SUPABASE_DB_URL", "postgresql://u:pw@db.example.com:5432/postgres"],
    ["SUPABASE_DB_URL", "postgresql://u:pw@localhost,example.com/postgres"],
    ["SUPABASE_DB_URL", "postgresql:///postgres"],
    ["SUPABASE_DB_URL", "http://127.0.0.1:54322/postgres"],
    ["SUPABASE_DB_URL", "not a url"],
  ])("rechaza %s con el valor %s", (name, value) => {
    expect(errorMessage({ ...VALID, [name]: value })).toMatch(
      new RegExp(`^${name} debe apuntar al equipo local`),
    );
  });

  it("rechaza una URL de base de datos con cadena de consulta, aun en un host local", () => {
    const url = `${VALID.SUPABASE_DB_URL}?host=db.example.com`;

    expect(errorMessage({ ...VALID, SUPABASE_DB_URL: url })).toMatch(
      /^SUPABASE_DB_URL debe apuntar al equipo local/,
    );
  });

  // El driver termina el host solo en "/" o "?": leería el host después de "#" y
  // se conectaría allí, mientras URL indica localhost.
  it.each([
    "postgresql://localhost#@db.example.com/postgres",
    `${VALID.SUPABASE_DB_URL}?`,
  ])("rechaza %s, que URL y el driver podrían leer de forma distinta", (url) => {
    expect(errorMessage({ ...VALID, SUPABASE_DB_URL: url })).toMatch(
      /^SUPABASE_DB_URL debe apuntar al equipo local/,
    );
  });

  it("no repite un valor rechazado", () => {
    const message = errorMessage({
      ...VALID,
      SUPABASE_DB_URL: "postgresql://u:hunter2@db.example.com/postgres",
    });

    expect(message).not.toContain("hunter2");
    expect(message).not.toContain("example.com");
  });

  it("nombra cada variable faltante o vacía sin mostrar valores", () => {
    const message = errorMessage({
      ...VALID,
      SUPABASE_URL: undefined,
      SUPABASE_SECRET_KEY: "  ",
    });

    expect(message).toBe(
      "Faltan variables de entorno: SUPABASE_URL, SUPABASE_SECRET_KEY.",
    );
  });

  it("nombra una sola variable faltante", () => {
    expect(errorMessage({ ...VALID, SUPABASE_DB_URL: undefined })).toBe(
      "Faltan variables de entorno: SUPABASE_DB_URL.",
    );
  });
});

describe("leerEntornoDePruebas", () => {
  const PRUEBAS = {
    ...VALID,
    SUPABASE_URL: "http://127.0.0.1:55321",
    SUPABASE_DB_URL:
      "postgresql://tester:test-password@127.0.0.1:55322/postgres",
  };

  it("acepta los puertos del entorno de pruebas", () => {
    expect(leerEntornoDePruebas(PRUEBAS)).toEqual(readLocalEnv(PRUEBAS));
  });

  it.each([
    ["SUPABASE_URL", "http://127.0.0.1:54321", "55321"],
    ["SUPABASE_URL", "http://127.0.0.1", "55321"],
    ["SUPABASE_DB_URL", VALID.SUPABASE_DB_URL, "55322"],
    ["SUPABASE_DB_URL", "postgresql://u:pw@localhost/postgres", "55322"],
  ])("rechaza %s con el valor %s", (name, value, puerto) => {
    expect(() => leerEntornoDePruebas({ ...PRUEBAS, [name]: value })).toThrow(
      `${name} debe apuntar al entorno de pruebas (puerto ${puerto})`,
    );
  });

  it("rechaza un equipo remoto aunque use el puerto de pruebas", () => {
    expect(() =>
      leerEntornoDePruebas({
        ...PRUEBAS,
        SUPABASE_URL: "https://proyecto.supabase.co:55321",
      }),
    ).toThrow(/^SUPABASE_URL debe apuntar al equipo local/);
  });

  it("indica con qué comandos ejecutar las pruebas si faltan variables", () => {
    expect(() => leerEntornoDePruebas({})).toThrow(
      /Faltan variables de entorno.*npm run test:db o npm run test:e2e/,
    );
  });
});

describe("assertReachable", () => {
  const databaseUp = async () => {};
  const servers: Server[] = [];
  const requests: { url?: string; apikey?: string | string[] }[] = [];

  afterEach(() => {
    for (const server of servers.splice(0)) server.close();
    requests.length = 0;
  });

  // Reemplaza al gateway de la API. Storage puede responder distinto que REST.
  async function apiAnswering(
    status: number,
    storageStatus = status,
  ): Promise<string> {
    const server = createServer((request, response) => {
      requests.push({ url: request.url, apikey: request.headers.apikey });
      const storage = request.url?.startsWith("/storage/");
      response.writeHead(storage ? storageStatus : status).end("{}");
    });
    servers.push(server);
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  // Nada escucha en el puerto 1.
  const CLOSED_API = "http://127.0.0.1:1";
  const CLOSED_DATABASE = "postgresql://tester:pw@127.0.0.1:1/postgres";

  function envWith(supabaseUrl: string) {
    return readLocalEnv({ ...VALID, SUPABASE_URL: supabaseUrl });
  }

  it("indica cómo iniciar la base de datos", () => {
    expect(UNREACHABLE_MESSAGE).toBe(
      "La base de datos local no está en ejecución. Inicie Docker y ejecute npm run db:start.",
    );
  });

  // Menos de 500, sin clave rechazada, significa que la API está atendiendo.
  it.each([200, 404])("pasa cuando la API responde %i", async (status) => {
    const env = envWith(await apiAnswering(status));

    await expect(
      assertReachable(env, { checkDatabase: databaseUp }),
    ).resolves.toBeUndefined();
    expect(requests).toHaveLength(2);
    expect(requests).toEqual(
      expect.arrayContaining([
        { url: "/rest/v1/", apikey: "test-publishable-key" },
        { url: "/storage/v1/bucket", apikey: "test-publishable-key" },
      ]),
    );
  });

  // Un cuerpo sin leer mantiene abierta la conexión y el comando tarda
  // segundos en terminar.
  it("descarta el cuerpo de cada respuesta", async () => {
    const env = envWith(await apiAnswering(200));
    const fetchReal = globalThis.fetch;
    const responses: Response[] = [];
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (...args) => {
      const response = await fetchReal(...args);
      responses.push(response);
      return response;
    });

    await assertReachable(env, { checkDatabase: databaseUp });
    spy.mockRestore();

    expect(responses.map((response) => response.bodyUsed)).toEqual([true, true]);
  });

  it("falla cuando el gateway informa que la API está caída", async () => {
    const env = envWith(await apiAnswering(503));

    await expect(
      assertReachable(env, { checkDatabase: databaseUp }),
    ).rejects.toThrow(UNREACHABLE_MESSAGE);
  });

  it("falla cuando nada escucha en el puerto de la API", async () => {
    await expect(
      assertReachable(envWith(CLOSED_API), { checkDatabase: databaseUp }),
    ).rejects.toThrow(UNREACHABLE_MESSAGE);
  });

  it("falla cuando falla la comprobación de la base, sin repetir su error", async () => {
    const env = envWith(await apiAnswering(200));
    const checkDatabase = async () => {
      throw new Error("password authentication failed");
    };

    await expect(assertReachable(env, { checkDatabase })).rejects.toHaveProperty(
      "message",
      UNREACHABLE_MESSAGE,
    );
  });

  // Errores tal como los lanza el driver cuando el servidor responde que no.
  const serverError = (code: string) => async () => {
    throw Object.assign(new Error("password=hunter2"), {
      name: "PostgresError",
      code,
    });
  };

  it.each([401, 403])(
    "nombra la clave publicable cuando la API responde %i",
    async (status) => {
      const env = envWith(await apiAnswering(status));

      await expect(
        assertReachable(env, { checkDatabase: databaseUp }),
      ).rejects.toHaveProperty(
        "message",
        "La API local rechazó la clave. Revise SUPABASE_PUBLISHABLE_KEY.",
      );
    },
  );

  // El gateway local deja llegar a REST con cualquier clave, o sin ella. Storage
  // rechaza con estado 400 una clave que no conoce.
  it("nombra la clave publicable cuando solo Storage la rechaza", async () => {
    const env = envWith(await apiAnswering(200, 400));

    await expect(
      assertReachable(env, { checkDatabase: databaseUp }),
    ).rejects.toHaveProperty(
      "message",
      "La API local rechazó la clave. Revise SUPABASE_PUBLISHABLE_KEY.",
    );
  });

  it("informa que no está en ejecución cuando Storage está caído", async () => {
    const env = envWith(await apiAnswering(200, 503));

    await expect(
      assertReachable(env, { checkDatabase: databaseUp }),
    ).rejects.toHaveProperty("message", UNREACHABLE_MESSAGE);
  });

  // Nombre de base erróneo, contraseña errónea, rol sin permiso de acceso.
  it.each(["3D000", "28P01", "28000"])(
    "nombra la URL de la base cuando el servidor rechaza con %s",
    async (code) => {
      const env = envWith(await apiAnswering(200));

      await expect(
        assertReachable(env, { checkDatabase: serverError(code) }),
      ).rejects.toHaveProperty(
        "message",
        `La base de datos local rechazó la conexión (código ${code}). Revise SUPABASE_DB_URL.`,
      );
    },
  );

  it("nombra ambas variables cuando ambas son rechazadas", async () => {
    const env = envWith(await apiAnswering(401));

    await expect(
      assertReachable(env, { checkDatabase: serverError("28P01") }),
    ).rejects.toHaveProperty(
      "message",
      "La base de datos local rechazó la conexión (código 28P01). Revise SUPABASE_DB_URL. La API local rechazó la clave. Revise SUPABASE_PUBLISHABLE_KEY.",
    );
  });

  // 57P03: el servidor responde mientras todavía está iniciando.
  it("informa que no está en ejecución mientras la base de datos inicia", async () => {
    const env = envWith(await apiAnswering(200));

    await expect(
      assertReachable(env, { checkDatabase: serverError("57P03") }),
    ).rejects.toHaveProperty("message", UNREACHABLE_MESSAGE);
  });

  it("informa que no está en ejecución si un lado está caído, diga lo que diga el otro", async () => {
    await expect(
      assertReachable(envWith(CLOSED_API), {
        checkDatabase: serverError("28P01"),
      }),
    ).rejects.toHaveProperty("message", UNREACHABLE_MESSAGE);
  });

  it("se conecta a la base de datos por defecto", async () => {
    const env = readLocalEnv({
      ...VALID,
      SUPABASE_URL: await apiAnswering(200),
      SUPABASE_DB_URL: CLOSED_DATABASE,
    });

    await expect(assertReachable(env)).rejects.toThrow(UNREACHABLE_MESSAGE);
  });
});

describe("loadLocalEnv", () => {
  const names = Object.keys(VALID);
  let previous: Record<string, string | undefined>;
  let folder: string;

  // Se apartan los valores del shell, así ningún valor real llega a un diff.
  beforeEach(() => {
    previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
    for (const name of names) delete process.env[name];
    folder = mkdtempSync(join(tmpdir(), "movefit-env-"));
  });

  afterEach(() => {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
    rmSync(folder, { recursive: true, force: true });
  });

  function fixture(file: string, keys: (keyof typeof VALID)[]): string {
    const path = join(folder, file);
    writeFileSync(path, keys.map((key) => `${key}=${VALID[key]}\n`).join(""));
    return path;
  }

  const appFile = () =>
    fixture("app.vars", ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]);
  const toolsFile = () =>
    fixture("tools.vars", ["SUPABASE_SECRET_KEY", "SUPABASE_DB_URL"]);

  it("lee los dos archivos locales", () => {
    expect(ENV_FILES).toEqual([".env.local", ".env.tools.local"]);
  });

  it("combina los valores de ambos archivos", () => {
    expect(loadLocalEnv([appFile(), toolsFile()])).toEqual(readLocalEnv(VALID));
  });

  it("conserva una variable ya definida", () => {
    process.env.SUPABASE_PUBLISHABLE_KEY = "from-the-shell";

    expect(loadLocalEnv([appFile(), toolsFile()]).publishableKey).toBe(
      "from-the-shell",
    );
  });

  it("nombra las variables de un archivo ausente", () => {
    expect(() => loadLocalEnv([appFile(), join(folder, "absent.vars")])).toThrow(
      "Faltan variables de entorno: SUPABASE_SECRET_KEY, SUPABASE_DB_URL.",
    );
  });

  it("nombra las cuatro cuando no existe ningún archivo", () => {
    expect(() => loadLocalEnv([join(folder, "absent.vars")])).toThrow(
      "Faltan variables de entorno: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SUPABASE_DB_URL.",
    );
  });
});
