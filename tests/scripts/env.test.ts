import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  assertReachable,
  ENV_FILES,
  loadLocalEnv,
  readLocalEnv,
  UNREACHABLE_MESSAGE,
} from "../../scripts/catalog/env";

// Fictional values; nothing here reaches a real service.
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
  throw new Error("Expected readLocalEnv to throw.");
}

describe("readLocalEnv", () => {
  it("returns the four values", () => {
    expect(readLocalEnv(VALID)).toEqual({
      supabaseUrl: "http://127.0.0.1:54321",
      publishableKey: "test-publishable-key",
      secretKey: "test-secret-key",
      databaseUrl: VALID.SUPABASE_DB_URL,
    });
  });

  it.each(["127.0.0.1", "localhost", "[::1]"])("accepts the host %s", (host) => {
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
  ])("refuses %s set to %s", (name, value) => {
    expect(errorMessage({ ...VALID, [name]: value })).toMatch(
      new RegExp(`^${name} must point to the local machine`),
    );
  });

  it("refuses a database URL with a query string, even on a local host", () => {
    const url = `${VALID.SUPABASE_DB_URL}?host=db.example.com`;

    expect(errorMessage({ ...VALID, SUPABASE_DB_URL: url })).toMatch(
      /^SUPABASE_DB_URL must point to the local machine/,
    );
  });

  // The driver ends the host part only at "/" or "?", so it would read the host
  // after "#" and connect there, while URL reports localhost.
  it.each([
    "postgresql://localhost#@db.example.com/postgres",
    `${VALID.SUPABASE_DB_URL}?`,
  ])("refuses %s, which URL and the driver could read differently", (url) => {
    expect(errorMessage({ ...VALID, SUPABASE_DB_URL: url })).toMatch(
      /^SUPABASE_DB_URL must point to the local machine/,
    );
  });

  it("does not repeat a refused value", () => {
    const message = errorMessage({
      ...VALID,
      SUPABASE_DB_URL: "postgresql://u:hunter2@db.example.com/postgres",
    });

    expect(message).not.toContain("hunter2");
    expect(message).not.toContain("example.com");
  });

  it("names every missing or blank variable without printing values", () => {
    const message = errorMessage({
      ...VALID,
      SUPABASE_URL: undefined,
      SUPABASE_SECRET_KEY: "  ",
    });

    expect(message).toBe(
      "Missing environment variables: SUPABASE_URL, SUPABASE_SECRET_KEY.",
    );
  });

  it("names a single missing variable", () => {
    expect(errorMessage({ ...VALID, SUPABASE_DB_URL: undefined })).toBe(
      "Missing environment variables: SUPABASE_DB_URL.",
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

  // Stands in for the API gateway. Storage may answer differently from REST.
  async function apiAnswering(
    status: number,
    storageStatus = status,
  ): Promise<string> {
    const server = createServer((request, response) => {
      requests.push({ url: request.url, apikey: request.headers.apikey });
      const storage = request.url?.startsWith("/storage/");
      response.writeHead(storage ? storageStatus : status).end();
    });
    servers.push(server);
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  // Port 1 has no listener.
  const CLOSED_API = "http://127.0.0.1:1";
  const CLOSED_DATABASE = "postgresql://tester:pw@127.0.0.1:1/postgres";

  function envWith(supabaseUrl: string) {
    return readLocalEnv({ ...VALID, SUPABASE_URL: supabaseUrl });
  }

  it("says how to start the database", () => {
    expect(UNREACHABLE_MESSAGE).toBe(
      "The local database is not running. Start Docker and run npm run db:start.",
    );
  });

  // Below 500, and not a refused key, means the API itself is serving.
  it.each([200, 404])("passes when the API answers %i", async (status) => {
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

  it("fails when the gateway reports the API is down", async () => {
    const env = envWith(await apiAnswering(503));

    await expect(
      assertReachable(env, { checkDatabase: databaseUp }),
    ).rejects.toThrow(UNREACHABLE_MESSAGE);
  });

  it("fails when nothing listens on the API port", async () => {
    await expect(
      assertReachable(envWith(CLOSED_API), { checkDatabase: databaseUp }),
    ).rejects.toThrow(UNREACHABLE_MESSAGE);
  });

  it("fails when the database check fails, without repeating its error", async () => {
    const env = envWith(await apiAnswering(200));
    const checkDatabase = async () => {
      throw new Error("password authentication failed");
    };

    await expect(assertReachable(env, { checkDatabase })).rejects.toHaveProperty(
      "message",
      UNREACHABLE_MESSAGE,
    );
  });

  // Errors as the driver raises them when the server answers and says no.
  const serverError = (code: string) => async () => {
    throw Object.assign(new Error("password=hunter2"), {
      name: "PostgresError",
      code,
    });
  };

  it.each([401, 403])(
    "names the publishable key when the API answers %i",
    async (status) => {
      const env = envWith(await apiAnswering(status));

      await expect(
        assertReachable(env, { checkDatabase: databaseUp }),
      ).rejects.toHaveProperty(
        "message",
        "The local API rejected the key. Check SUPABASE_PUBLISHABLE_KEY.",
      );
    },
  );

  // The local gateway lets any key, or none, reach REST. Storage refuses a key
  // it does not know with status 400.
  it("names the publishable key when only Storage refuses it", async () => {
    const env = envWith(await apiAnswering(200, 400));

    await expect(
      assertReachable(env, { checkDatabase: databaseUp }),
    ).rejects.toHaveProperty(
      "message",
      "The local API rejected the key. Check SUPABASE_PUBLISHABLE_KEY.",
    );
  });

  it("says not running when Storage is down", async () => {
    const env = envWith(await apiAnswering(200, 503));

    await expect(
      assertReachable(env, { checkDatabase: databaseUp }),
    ).rejects.toHaveProperty("message", UNREACHABLE_MESSAGE);
  });

  // Wrong database name, wrong password, role not allowed to log in.
  it.each(["3D000", "28P01", "28000"])(
    "names the database URL when the server refuses with %s",
    async (code) => {
      const env = envWith(await apiAnswering(200));

      await expect(
        assertReachable(env, { checkDatabase: serverError(code) }),
      ).rejects.toHaveProperty(
        "message",
        `The local database rejected the connection (code ${code}). Check SUPABASE_DB_URL.`,
      );
    },
  );

  it("names both variables when both are refused", async () => {
    const env = envWith(await apiAnswering(401));

    await expect(
      assertReachable(env, { checkDatabase: serverError("28P01") }),
    ).rejects.toHaveProperty(
      "message",
      "The local database rejected the connection (code 28P01). Check SUPABASE_DB_URL. The local API rejected the key. Check SUPABASE_PUBLISHABLE_KEY.",
    );
  });

  // 57P03: the server answers while it is still starting up.
  it("says not running while the database is starting", async () => {
    const env = envWith(await apiAnswering(200));

    await expect(
      assertReachable(env, { checkDatabase: serverError("57P03") }),
    ).rejects.toHaveProperty("message", UNREACHABLE_MESSAGE);
  });

  it("says not running when one side is down, whatever the other says", async () => {
    await expect(
      assertReachable(envWith(CLOSED_API), {
        checkDatabase: serverError("28P01"),
      }),
    ).rejects.toHaveProperty("message", UNREACHABLE_MESSAGE);
  });

  it("connects to the database by default", async () => {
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

  // The shell's own values are set aside, so no real value can reach a diff.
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

  it("reads the two local files", () => {
    expect(ENV_FILES).toEqual([".env.local", ".env.tools.local"]);
  });

  it("combines the values of both files", () => {
    expect(loadLocalEnv([appFile(), toolsFile()])).toEqual(readLocalEnv(VALID));
  });

  it("keeps a variable that is already set", () => {
    process.env.SUPABASE_PUBLISHABLE_KEY = "from-the-shell";

    expect(loadLocalEnv([appFile(), toolsFile()]).publishableKey).toBe(
      "from-the-shell",
    );
  });

  it("names the variables of a missing file", () => {
    expect(() => loadLocalEnv([appFile(), join(folder, "absent.vars")])).toThrow(
      "Missing environment variables: SUPABASE_SECRET_KEY, SUPABASE_DB_URL.",
    );
  });

  it("names all four when neither file exists", () => {
    expect(() => loadLocalEnv([join(folder, "absent.vars")])).toThrow(
      "Missing environment variables: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SUPABASE_DB_URL.",
    );
  });
});
