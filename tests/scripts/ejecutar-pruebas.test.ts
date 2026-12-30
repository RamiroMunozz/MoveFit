import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lanzar, principal } from "../../scripts/pruebas/ejecutar";

// Ninguna prueba de este archivo inicia contenedores ni ejecuta las pruebas de
// base de datos: el estado de la CLI y los procesos son dobles.

// Se envuelven las lecturas y escrituras para comprobar que ninguna sea de un
// archivo de entorno.
vi.mock("node:fs", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs")>();
  return {
    ...real,
    existsSync: vi.fn(real.existsSync),
    readFileSync: vi.fn(real.readFileSync),
    writeFileSync: vi.fn(real.writeFileSync),
  };
});

// Valores ficticios, con los nombres que devuelve "supabase status".
const ESTADO = {
  API_URL: "http://127.0.0.1:55321",
  PUBLISHABLE_KEY: "clave-publicable-ficticia",
  SECRET_KEY: "clave-secreta-ficticia",
  DB_URL: "postgresql://postgres:ficticia@127.0.0.1:55322/postgres",
};

const VARIABLES = {
  SUPABASE_URL: ESTADO.API_URL,
  SUPABASE_PUBLISHABLE_KEY: ESTADO.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: ESTADO.SECRET_KEY,
  SUPABASE_DB_URL: ESTADO.DB_URL,
};

const VITEST = [
  "node_modules/vitest/vitest.mjs",
  "run",
  "--config",
  "vitest.db.config.mts",
];
const COMPILACION = ["node_modules/next/dist/bin/next", "build"];
const PLAYWRIGHT = ["node_modules/@playwright/test/cli.js", "test"];

function dependencias({
  estado = { status: 0, salida: JSON.stringify(ESTADO) },
  codigos = [] as number[],
} = {}) {
  return {
    leerEstado: vi.fn(() => estado),
    lanzar: vi.fn<typeof lanzar>(() => codigos.shift() ?? 0),
  };
}

type Dobles = ReturnType<typeof dependencias>;

const argumentos = (deps: Dobles) =>
  deps.lanzar.mock.calls.map(([programa, args]) => [programa, args]);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("el ejecutor de las pruebas", () => {
  it("lanza las pruebas de base de datos con un programa y argumentos fijos", () => {
    const deps = dependencias();

    expect(principal(["db"], deps)).toBe(0);

    expect(argumentos(deps)).toEqual([[process.execPath, VITEST]]);
  });

  it("compila y después lanza las pruebas de extremo a extremo", () => {
    const deps = dependencias();

    expect(principal(["e2e"], deps)).toBe(0);

    expect(argumentos(deps)).toEqual([
      [process.execPath, COMPILACION],
      [process.execPath, PLAYWRIGHT],
    ]);
  });

  it("entrega las cuatro variables del entorno de pruebas al proceso", () => {
    vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("SUPABASE_PROJECT_ID", "MoveFit");
    const deps = dependencias();

    principal(["e2e"], deps);

    for (const [, , env] of deps.lanzar.mock.calls) {
      const recibidas = Object.entries(env).filter(([nombre]) =>
        nombre.startsWith("SUPABASE_"),
      );
      expect(Object.fromEntries(recibidas)).toEqual(VARIABLES);
      expect(env.PATH ?? env.Path).toBeTruthy();
    }
    expect(deps.lanzar).toHaveBeenCalledTimes(2);
  });

  it("no lee ni escribe archivos de entorno", () => {
    const carga = vi.spyOn(process, "loadEnvFile");

    principal(["db"], dependencias());

    const rutas = [fs.existsSync, fs.readFileSync, fs.writeFileSync].flatMap(
      (funcion) => vi.mocked(funcion).mock.calls.map(([ruta]) => String(ruta)),
    );
    expect(rutas.filter((ruta) => /\.env/.test(ruta))).toEqual([]);
    expect(carga).not.toHaveBeenCalled();
  });

  it.each([
    [[]],
    [["reset"]],
    [["db", "--config", "otra.mts"]],
    [["e2e", "--ui"]],
    [["db && echo"]],
  ])("rechaza los argumentos %j sin ejecutar nada", (args) => {
    const deps = dependencias();

    expect(() => principal(args, deps)).toThrow("Uso:");

    expect(deps.leerEstado).not.toHaveBeenCalled();
    expect(deps.lanzar).not.toHaveBeenCalled();
  });

  it.each([
    ["la CLI falla", { status: 1, salida: "" }],
    ["la salida no es JSON", { status: 0, salida: "Stopped" }],
    [
      "falta una clave",
      {
        status: 0,
        salida: JSON.stringify({ ...ESTADO, SECRET_KEY: undefined }),
      },
    ],
  ])(
    "indica que falta el entorno de pruebas cuando %s",
    (_caso, estado) => {
      const deps = dependencias({ estado });

      expect(() => principal(["db"], deps)).toThrow(
        /El entorno de pruebas no está en ejecución.*npm run pruebas:iniciar/,
      );

      expect(deps.lanzar).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["la API de desarrollo", { API_URL: "http://127.0.0.1:54321" }],
    [
      "la base de desarrollo",
      { DB_URL: "postgresql://postgres:ficticia@127.0.0.1:54322/postgres" },
    ],
    ["otro equipo", { API_URL: "http://pruebas.invalid:55321" }],
  ])("se niega ante %s sin lanzar nada", (_caso, cambio) => {
    const deps = dependencias({
      estado: { status: 0, salida: JSON.stringify({ ...ESTADO, ...cambio }) },
    });

    expect(() => principal(["db"], deps)).toThrow("debe apuntar");

    expect(deps.lanzar).not.toHaveBeenCalled();
  });

  it("devuelve el estado de una compilación fallida y no sigue", () => {
    const deps = dependencias({ codigos: [2] });

    expect(principal(["e2e"], deps)).toBe(2);

    expect(deps.lanzar).toHaveBeenCalledOnce();
  });

  it("devuelve el estado de unas pruebas que fallan", () => {
    expect(principal(["db"], dependencias({ codigos: [1] }))).toBe(1);
    expect(principal(["e2e"], dependencias({ codigos: [0, 3] }))).toBe(3);
  });

  it("propaga el estado de un proceso real que falla", () => {
    expect(lanzar(process.execPath, ["-e", "process.exit(7)"], process.env)).toBe(
      7,
    );
  });

  it("entrega cada argumento tal cual, sin shell", () => {
    const texto = "a && exit 3";
    const codigo = `process.exit(process.argv[1] === ${JSON.stringify(texto)} ? 5 : 1)`;

    expect(lanzar(process.execPath, ["-e", codigo, texto], process.env)).toBe(5);
  });

  it("el script rechaza un argumento desconocido con salida distinta de cero", () => {
    const { status, stderr } = spawnSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/pruebas/ejecutar.ts", "otra"],
      { encoding: "utf8" },
    );

    expect(status).toBe(1);
    expect(stderr).toContain("Uso:");
  });
});
