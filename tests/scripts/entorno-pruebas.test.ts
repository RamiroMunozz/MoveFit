import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  configuracionDePruebas,
  generarEntorno,
  lanzar,
  principal,
} from "../../scripts/pruebas/entorno";

// Ninguna prueba de este archivo inicia ni detiene contenedores.

// Solo se lee: la generación nunca cambia la configuración de desarrollo.
const CONFIG = readFileSync("supabase/config.jsonc", "utf8");

/** Las líneas que la CLI interpreta, sin los comentarios. */
function declarado(config: string): string {
  return config
    .split("\n")
    .filter((linea) => !linea.trim().startsWith("//"))
    .join("\n");
}

describe("la configuración del entorno de pruebas", () => {
  it("cambia el nombre del proyecto", () => {
    const config = declarado(configuracionDePruebas(CONFIG));

    expect(config).toContain('"project_id": "MoveFit-pruebas",');
    expect(config).not.toContain('"project_id": "MoveFit",');
  });

  it("pasa todos los puertos declarados de 543xx a 553xx", () => {
    const config = declarado(configuracionDePruebas(CONFIG));
    const puertos = [...config.matchAll(/"(\w*port)": (\d+)/g)]
      .map(([, , puerto]) => puerto)
      .filter((puerto) => /^5[45]3\d\d$/.test(puerto));

    expect(puertos.sort()).toEqual([
      "55320",
      "55321",
      "55322",
      "55323",
      "55324",
      "55327",
      "55329",
    ]);
  });

  it("deja igual todo lo demás", () => {
    const deshecho = configuracionDePruebas(CONFIG)
      .replace('"MoveFit-pruebas"', '"MoveFit"')
      .replace(/(port": )553(\d\d)/g, "$1543$2");

    expect(deshecho).toBe(CONFIG);
  });

  it.each([
    ["el nombre del proyecto", '"project_id": "MoveFit"', '"project_id": "Otro"'],
    ["el puerto de la API", '"port": 54321', '"port": 9999'],
    ["el puerto de la base", '"port": 54322', '"port": 9999'],
    ["el puerto sombra", '"shadow_port": 54320', '"shadow_port": 9999'],
  ])("falla si no encuentra %s", (_caso, esperado, otro) => {
    expect(() =>
      configuracionDePruebas(CONFIG.replace(esperado, otro)),
    ).toThrow(esperado);
  });

  it("falla si aparece un puerto 543xx que no sabe cambiar", () => {
    const config = CONFIG.replace('"api": {', '"api": {\n    "port": 54399,');

    expect(() => configuracionDePruebas(config)).toThrow("54399");
  });
});

describe("la generación del entorno", () => {
  let carpeta: string;
  let origen: string;
  let destino: string;

  beforeEach(() => {
    carpeta = mkdtempSync(join(tmpdir(), "movefit-pruebas-"));
    origen = join(carpeta, "supabase");
    destino = join(carpeta, "generado");
    mkdirSync(join(origen, "migrations"), { recursive: true });
    writeFileSync(join(origen, "config.jsonc"), CONFIG);
    writeFileSync(join(origen, "migrations", "20260101000000_base.sql"), "-- a");
  });

  afterEach(() => {
    rmSync(carpeta, { recursive: true, force: true });
  });

  const generado = (...partes: string[]) =>
    join(destino, "supabase", ...partes);
  const migraciones = () => readdirSync(generado("migrations")).sort();

  it("escribe la configuración derivada y copia las migraciones", () => {
    generarEntorno({ origen, destino });

    expect(readFileSync(generado("config.jsonc"), "utf8")).toBe(
      configuracionDePruebas(CONFIG),
    );
    expect(
      readFileSync(generado("migrations", "20260101000000_base.sql"), "utf8"),
    ).toBe("-- a");
  });

  // Va primero: así una migración nueva siempre queda después de la última
  // aplicada y "migration up" la acepta.
  it("agrega antes de las demás la migración que crea la marca", () => {
    generarEntorno({ origen, destino });

    const [marca, ...resto] = migraciones();
    expect(resto).toEqual(["20260101000000_base.sql"]);
    expect(marca).toBe("20000101000000_entorno_pruebas.sql");
    expect(readFileSync(generado("migrations", marca), "utf8")).toContain(
      "create table entorno_pruebas.marca",
    );
  });

  it("no toca el origen", () => {
    generarEntorno({ origen, destino });

    expect(readFileSync(join(origen, "config.jsonc"), "utf8")).toBe(CONFIG);
    expect(readdirSync(join(origen, "migrations"))).toEqual([
      "20260101000000_base.sql",
    ]);
  });

  it("quita las migraciones que ya no existen y conserva el resto", () => {
    generarEntorno({ origen, destino });
    writeFileSync(generado("migrations", "20260102000000_vieja.sql"), "");
    mkdirSync(generado(".temp"));

    generarEntorno({ origen, destino });

    expect(migraciones()).toEqual([
      "20000101000000_entorno_pruebas.sql",
      "20260101000000_base.sql",
    ]);
    expect(existsSync(generado(".temp"))).toBe(true);
  });

  it("no escribe nada si la configuración no es la esperada", () => {
    writeFileSync(join(origen, "config.jsonc"), "{}");

    expect(() => generarEntorno({ origen, destino })).toThrow("project_id");

    expect(existsSync(destino)).toBe(false);
  });
});

// Amenaza de procesos (diseño): programa y argumentos fijos, sin shell, y el
// código de salida se propaga.
describe("los comandos del entorno", () => {
  const CLI = "node_modules/supabase/dist/supabase.js";

  function dependencias(estados: number[] = []) {
    return {
      generar: vi.fn(() => {}),
      lanzar: vi.fn(() => estados.shift() ?? 0),
    };
  }

  it("iniciar genera, inicia y aplica las migraciones pendientes", () => {
    const deps = dependencias();

    expect(principal(["iniciar"], deps)).toBe(0);

    expect(deps.generar).toHaveBeenCalledOnce();
    expect(deps.lanzar.mock.calls).toEqual([
      [
        process.execPath,
        [CLI, "start", "--workdir", ".pruebas", "--agent", "no"],
      ],
      [
        process.execPath,
        [CLI, "migration", "up", "--workdir", ".pruebas", "--agent", "no"],
      ],
    ]);
  });

  // Nombra el proyecto: nunca puede alcanzar los datos de desarrollo.
  it("detener descarta solo el entorno de pruebas", () => {
    const deps = dependencias();

    expect(principal(["detener"], deps)).toBe(0);

    expect(deps.lanzar.mock.calls).toEqual([
      [
        process.execPath,
        [CLI, "stop", "--project-id", "MoveFit-pruebas", "--no-backup"],
      ],
    ]);
  });

  it.each([
    [[]],
    [["reiniciar"]],
    [["iniciar", "--linked"]],
    [["detener", "--all"]],
    [["iniciar && echo"]],
  ])("rechaza los argumentos %j sin ejecutar nada", (args) => {
    const deps = dependencias();

    expect(() => principal(args, deps)).toThrow("Uso:");

    expect(deps.generar).not.toHaveBeenCalled();
    expect(deps.lanzar).not.toHaveBeenCalled();
  });

  it("devuelve el estado de un inicio fallido y no sigue", () => {
    const deps = dependencias([3]);

    expect(principal(["iniciar"], deps)).toBe(3);

    expect(deps.lanzar).toHaveBeenCalledOnce();
  });

  it("devuelve el estado de una migración fallida", () => {
    expect(principal(["iniciar"], dependencias([0, 4]))).toBe(4);
  });

  it("propaga el estado de un proceso que falla", () => {
    expect(lanzar(process.execPath, ["-e", "process.exit(7)"])).toBe(7);
  });

  it("entrega cada argumento tal cual, sin shell", () => {
    const texto = "a && exit 3";
    const codigo = `process.exit(process.argv[1] === ${JSON.stringify(texto)} ? 5 : 1)`;

    expect(lanzar(process.execPath, ["-e", codigo, texto])).toBe(5);
  });

  it("no pasa al proceso las variables SUPABASE_ del equipo", () => {
    vi.stubEnv("SUPABASE_PROJECT_ID", "MoveFit");
    const codigo = "process.exit(process.env.SUPABASE_PROJECT_ID ? 1 : 0)";

    expect(lanzar(process.execPath, ["-e", codigo])).toBe(0);
    vi.unstubAllEnvs();
  });

  it("el script rechaza un argumento desconocido con salida distinta de cero", () => {
    const { status, stderr } = spawnSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/pruebas/entorno.ts", "otra"],
      { encoding: "utf8" },
    );

    expect(status).toBe(1);
    expect(stderr).toContain("Uso:");
  });
});
