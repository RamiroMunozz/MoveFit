import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { readLocalEnv } from "../../scripts/catalog/env";
import {
  decidirReinicio,
  esperarHasta,
  leerEstadoReinicio,
  reiniciar,
  type EstadoReinicio,
} from "../../scripts/catalog/reset";

// Ninguna prueba de este archivo ejecuta un reinicio real.

const LOCAL = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_ficticia",
  SUPABASE_SECRET_KEY: "sb_secret_ficticia",
  SUPABASE_DB_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
};

const SIN_DATOS: EstadoReinicio = { tipo: "sin-datos-store" };
const CON_DATOS: EstadoReinicio = {
  tipo: "datos-store",
  nombres: ["Producto real", "Categoría real"],
};
const SIN_TABLAS: EstadoReinicio = { tipo: "sin-tablas" };
const DESCONOCIDO: EstadoReinicio = { tipo: "desconocido" };

describe("la decisión de reinicio", () => {
  it.each([
    ["sin datos store", SIN_DATOS, false],
    ["sin datos store", SIN_DATOS, true],
    ["con datos store", CON_DATOS, true],
    ["sin tablas del catálogo", SIN_TABLAS, false],
    ["sin tablas del catálogo", SIN_TABLAS, true],
    ["con la verificación fallida", DESCONOCIDO, true],
  ])("reinicia %s (opción: %#)", (_caso, estado, borrarDatosStore) => {
    expect(decidirReinicio(estado, borrarDatosStore)).toEqual({
      reinicia: true,
    });
  });

  it("se niega con datos store y enumera los nombres", () => {
    const decision = decidirReinicio(CON_DATOS, false);

    expect(decision).toEqual({
      reinicia: false,
      mensaje: expect.stringContaining("Producto real, Categoría real."),
    });
  });

  it("se niega si no puede descartar datos ingresados a mano", () => {
    expect(decidirReinicio(DESCONOCIDO, false)).toEqual({
      reinicia: false,
      mensaje: expect.stringContaining(
        "No se pudo descartar que haya datos ingresados a mano",
      ),
    });
  });
});

function dependencias(estado: EstadoReinicio, variables = LOCAL) {
  return {
    cargarEntorno: () => readLocalEnv(variables),
    leerEstado: vi.fn(async () => estado),
    ejecutarReinicio: vi.fn(async () => {}),
    cargarCatalogo: vi.fn(async () => {}),
  };
}

describe("el comando de reinicio", () => {
  it("reinicia y luego carga el catálogo ficticio", async () => {
    const deps = dependencias(SIN_DATOS);
    const orden: string[] = [];
    deps.ejecutarReinicio.mockImplementation(async () => {
      orden.push("reinicio");
    });
    deps.cargarCatalogo.mockImplementation(async () => {
      orden.push("seed");
    });

    await reiniciar([], deps);

    expect(orden).toEqual(["reinicio", "seed"]);
  });

  it("no ejecuta nada cuando se niega", async () => {
    const deps = dependencias(CON_DATOS);

    await expect(reiniciar([], deps)).rejects.toThrow("Producto real");

    expect(deps.ejecutarReinicio).not.toHaveBeenCalled();
    expect(deps.cargarCatalogo).not.toHaveBeenCalled();
  });

  it("omite la verificación con la opción de confirmación", async () => {
    const deps = dependencias(DESCONOCIDO);

    await reiniciar(["--borrar-datos-store"], deps);

    expect(deps.leerEstado).not.toHaveBeenCalled();
    expect(deps.ejecutarReinicio).toHaveBeenCalledOnce();
  });

  it("no carga el catálogo si el reinicio falla", async () => {
    const deps = dependencias(SIN_DATOS);
    deps.ejecutarReinicio.mockRejectedValue(new Error("La CLI falló."));

    await expect(reiniciar([], deps)).rejects.toThrow("La CLI falló.");

    expect(deps.cargarCatalogo).not.toHaveBeenCalled();
  });

  it.each([
    [["--borrar-datos"]],
    [["--borrar-datos-store", "--linked"]],
    [["--borrar-datos-store", "--borrar-datos-store"]],
  ])("rechaza los argumentos %j sin ejecutar nada", async (args) => {
    const deps = dependencias(SIN_DATOS);

    await expect(reiniciar(args, deps)).rejects.toThrow("Uso:");

    expect(deps.ejecutarReinicio).not.toHaveBeenCalled();
  });

  it.each([[[]], [["--borrar-datos-store"]]])(
    "aplica la regla de solo local con los argumentos %j",
    async (args) => {
      const deps = dependencias(SIN_DATOS, {
        ...LOCAL,
        SUPABASE_URL: "https://proyecto.supabase.co",
      });

      await expect(reiniciar(args, deps)).rejects.toThrow("equipo local");

      expect(deps.ejecutarReinicio).not.toHaveBeenCalled();
    },
  );
});

describe("la lectura del estado", () => {
  const leer = (SUPABASE_DB_URL: string) =>
    leerEstadoReinicio(readLocalEnv({ ...LOCAL, SUPABASE_DB_URL }));

  // La CLI siempre reinicia la base "postgres" del puerto configurado: mirar
  // otra base podría dar por vacía una que tiene datos.
  it.each([
    "postgresql://postgres:postgres@127.0.0.1:5433/postgres",
    "postgresql://postgres:postgres@127.0.0.1:54322/template1",
    "postgresql://postgres:postgres@127.0.0.1/postgres",
  ])("no da por buena otra base de datos (%s)", async (url) => {
    await expect(leer(url)).resolves.toEqual(DESCONOCIDO);
  });

  it("espera la base en el puerto que configura la CLI", () => {
    const config = readFileSync("supabase/config.jsonc", "utf8");

    expect(config).toMatch(/"db": \{[^}]*?"port": 54322,/);
  });
});

describe("la espera de los servicios después del reinicio", () => {
  it("reintenta hasta que la operación tiene éxito", async () => {
    const operacion = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("Todavía no"))
      .mockRejectedValueOnce(new Error("Todavía no"))
      .mockResolvedValue();

    await esperarHasta(operacion, { limiteMs: 1000, pausaMs: 1 });

    expect(operacion).toHaveBeenCalledTimes(3);
  });

  it("abandona al llegar al límite con el último error", async () => {
    const operacion = async () => {
      throw new Error("Sigue sin responder");
    };

    await expect(
      esperarHasta(operacion, { limiteMs: 20, pausaMs: 5 }),
    ).rejects.toThrow("Sigue sin responder");
  });
});
