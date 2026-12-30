import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { prepararPruebas } from "../../scripts/catalog/pruebas";
import type { Sql } from "../../scripts/catalog/store";

// Los dos controles antes de borrar: destino y marca. Nada de este archivo abre
// una conexión: el escritor, las imágenes y la comprobación de servicios son
// dobles, y la base de datos de la marca es falsa.

const dobles = vi.hoisted(() => ({
  connect: vi.fn(() => ({ end: async () => {} })),
  replaceCatalog: vi.fn(async () => {}),
  subirImagenesMuestra: vi.fn(async () => {}),
  assertReachable: vi.fn(async () => {}),
}));

vi.mock("../../scripts/catalog/store", () => ({
  connect: dobles.connect,
  replaceCatalog: dobles.replaceCatalog,
}));
vi.mock("../../scripts/catalog/imagenes", () => ({
  subirImagenesMuestra: dobles.subirImagenesMuestra,
}));
vi.mock("../../scripts/catalog/env", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("../../scripts/catalog/env")>();
  return {
    ...real,
    assertReachable: dobles.assertReachable,
    // Las pruebas unitarias nunca leen archivos de entorno.
    loadLocalEnv: () => real.readLocalEnv(process.env),
  };
});

const DE_PRUEBAS = {
  SUPABASE_URL: "http://127.0.0.1:55321",
  SUPABASE_PUBLISHABLE_KEY: "clave-publicable-ficticia",
  SUPABASE_SECRET_KEY: "clave-secreta-ficticia",
  SUPABASE_DB_URL: "postgresql://postgres:ficticia@127.0.0.1:55322/postgres",
};

function usar(cambios: Partial<typeof DE_PRUEBAS> = {}): void {
  for (const [nombre, valor] of Object.entries({
    ...DE_PRUEBAS,
    ...cambios,
  })) {
    vi.stubEnv(nombre, valor);
  }
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("la preparación de las pruebas", () => {
  it("escribe en el entorno de pruebas", async () => {
    usar();

    await prepararPruebas(sampleCatalog);

    expect(dobles.connect).toHaveBeenCalledWith(DE_PRUEBAS.SUPABASE_DB_URL);
    expect(dobles.replaceCatalog).toHaveBeenCalledOnce();
  });

  it.each([
    ["la API de desarrollo", { SUPABASE_URL: "http://127.0.0.1:54321" }],
    [
      "la base de desarrollo",
      {
        SUPABASE_DB_URL:
          "postgresql://postgres:ficticia@127.0.0.1:54322/postgres",
      },
    ],
    ["un equipo remoto", { SUPABASE_URL: "http://pruebas.invalid:55321" }],
    [
      "otro puerto",
      {
        SUPABASE_DB_URL:
          "postgresql://postgres:ficticia@127.0.0.1:5432/postgres",
      },
    ],
  ])("se niega ante %s sin conectarse", async (_caso, cambio) => {
    usar(cambio);

    await expect(prepararPruebas(sampleCatalog)).rejects.toThrow(
      "debe apuntar",
    );

    expect(dobles.assertReachable).not.toHaveBeenCalled();
    expect(dobles.connect).not.toHaveBeenCalled();
    expect(dobles.replaceCatalog).not.toHaveBeenCalled();
    expect(dobles.subirImagenesMuestra).not.toHaveBeenCalled();
  });

  it("nombra el entorno de pruebas cuando no está en ejecución", async () => {
    const { UNREACHABLE_MESSAGE } = await import("../../scripts/catalog/env");
    usar();
    dobles.assertReachable.mockRejectedValueOnce(new Error(UNREACHABLE_MESSAGE));

    await expect(prepararPruebas(sampleCatalog)).rejects.toThrow(
      /El entorno de pruebas no está en ejecución.*npm run pruebas:iniciar/,
    );

    expect(dobles.connect).not.toHaveBeenCalled();
  });
});

describe("la marca del entorno de pruebas", () => {
  /** Anota cada consulta; solo responde si la tabla marcadora existe. */
  function baseFalsa(marcada: boolean) {
    const consultas: string[] = [];
    const tx = async (partes: TemplateStringsArray) => {
      const consulta = partes.join("?");
      consultas.push(consulta);
      return consulta.includes("entorno_pruebas.marca")
        ? [{ presente: marcada }]
        : [];
    };
    const sql = {
      begin: (accion: (transaccion: typeof tx) => Promise<void>) => accion(tx),
    };
    return { sql: sql as unknown as Sql, consultas };
  }

  async function reemplazar(sql: Sql) {
    const { replaceCatalog } = await vi.importActual<
      typeof import("../../scripts/catalog/store")
    >("../../scripts/catalog/store");
    return replaceCatalog(sql, {
      ...sampleCatalog,
      categories: [],
      products: [],
    });
  }

  it("se niega sin borrar ni insertar en una base sin la marca", async () => {
    const { sql, consultas } = baseFalsa(false);

    await expect(reemplazar(sql)).rejects.toThrow(
      "no tiene la marca del entorno de pruebas",
    );

    expect(consultas).toHaveLength(1);
  });

  it("con la marca, la comprueba antes y borra también los datos store", async () => {
    const { sql, consultas } = baseFalsa(true);

    await reemplazar(sql);

    expect(consultas[0]).toContain("entorno_pruebas.marca");
    expect(consultas.slice(1).map((c) => c.trim().replace(/\s+/g, " "))).toEqual(
      [
        "delete from public.products",
        "delete from public.categories where padre_id is not null",
        "delete from public.categories",
        "delete from public.marcas",
      ],
    );
  });
});
