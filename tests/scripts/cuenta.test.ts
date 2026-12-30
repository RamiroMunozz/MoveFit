import { spawnSync } from "node:child_process";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import {
  cuenta,
  leerCorreo,
  leerOculto,
  MINIMO_CONTRASENA,
  validarContrasena,
  verificarDueno,
  type DependenciasCuenta,
} from "../../scripts/catalog/cuenta";
import { readLocalEnv } from "../../scripts/catalog/env";

// Ninguna prueba de este archivo llega a un servicio: las dependencias son
// dobles y los destinos, ficticios.

const LOCAL = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
  SUPABASE_SECRET_KEY: "test-secret-key",
  SUPABASE_DB_URL: "postgresql://tester:test-password@127.0.0.1:54322/postgres",
};
const CORREO = "dueno@example.com";
const CLAVE = "clave-ficticia-larga";

function dependencias(respuestas: readonly string[] = [CLAVE, CLAVE]) {
  return {
    cargarEntorno: vi.fn<DependenciasCuenta["cargarEntorno"]>(() =>
      readLocalEnv(LOCAL),
    ),
    pedir: vi.fn<DependenciasCuenta["pedir"]>(async () => [...respuestas]),
    guardar: vi.fn<DependenciasCuenta["guardar"]>(async () => "creada"),
  };
}

describe("los argumentos del comando de la cuenta", () => {
  it("recibe solo el correo, en minúsculas", () => {
    expect(leerCorreo(["Dueno@Example.com"])).toBe(CORREO);
  });

  it.each([
    ["sin correo", []],
    ["con un correo sin arroba", ["dueno"]],
    ["con una opción en lugar del correo", ["--correo"]],
  ])("se niega %s", (_caso, args) => {
    expect(() => leerCorreo(args)).toThrow("npm run cuenta");
  });

  it.each([
    [[CORREO, CLAVE]],
    [[CORREO, "--password", CLAVE]],
    [[CORREO, `--password=${CLAVE}`]],
  ])("no recibe la contraseña como argumento", (args) => {
    let mensaje = "";
    try {
      leerCorreo(args);
    } catch (error) {
      mensaje = (error as Error).message;
    }

    expect(mensaje).toContain("La contraseña no se recibe como argumento");
    expect(mensaje).not.toContain(CLAVE);
  });
});

describe("las reglas de la cuenta", () => {
  it("exige un mínimo de 12 caracteres", () => {
    expect(MINIMO_CONTRASENA).toBe(12);
    expect(() => validarContrasena("once-letras")).toThrow("12 caracteres");
    expect(() => validarContrasena("doce-letras-")).not.toThrow();
  });

  it.each([
    ["no hay dueño", null],
    ["es el mismo correo", "Dueno@Example.com"],
  ])("admite el correo cuando %s", (_caso, actual) => {
    expect(() => verificarDueno(actual, CORREO)).not.toThrow();
  });

  it("se niega a registrar un segundo correo", () => {
    expect(() => verificarDueno("otra@example.com", CORREO)).toThrow(
      "Ya hay una cuenta de dueño con otro correo",
    );
  });
});

describe("el comando de la cuenta", () => {
  it("pide la contraseña dos veces y la guarda sin mostrarla", async () => {
    const deps = dependencias();

    const mensaje = await cuenta([CORREO], deps);

    expect(deps.pedir.mock.calls[0]![0]).toHaveLength(2);
    expect(deps.guardar).toHaveBeenCalledWith(readLocalEnv(LOCAL), {
      correo: CORREO,
      contrasena: CLAVE,
    });
    expect(mensaje).toContain("Se creó la cuenta del dueño");
    expect(mensaje).not.toContain(CLAVE);
  });

  it("avisa cuando restablece la contraseña de una cuenta existente", async () => {
    const deps = dependencias();
    deps.guardar.mockResolvedValue("actualizada");

    expect(await cuenta([CORREO], deps)).toContain(
      "Se restableció la contraseña",
    );
  });

  it.each([
    ["una contraseña corta", ["corta", "corta"], "12 caracteres"],
    ["dos contraseñas distintas", [CLAVE, `${CLAVE}x`], "no coinciden"],
  ])("no guarda nada con %s", async (_caso, respuestas, motivo) => {
    const deps = dependencias(respuestas);

    await expect(cuenta([CORREO], deps)).rejects.toThrow(motivo);
    expect(deps.guardar).not.toHaveBeenCalled();
  });

  it.each(["SUPABASE_URL", "SUPABASE_DB_URL"])(
    "se niega antes de pedir la contraseña si %s no es local",
    async (nombre) => {
      const deps = dependencias();
      deps.cargarEntorno.mockImplementation(() =>
        readLocalEnv({
          ...LOCAL,
          [nombre]:
            nombre === "SUPABASE_URL"
              ? "https://proyecto.example.com"
              : "postgresql://u:p@db.example.com:5432/postgres",
        }),
      );

      await expect(cuenta([CORREO], deps)).rejects.toThrow(nombre);
      expect(deps.pedir).not.toHaveBeenCalled();
      expect(deps.guardar).not.toHaveBeenCalled();
    },
  );

  it("el proceso termina con error y sin preguntar ante un destino remoto", () => {
    // Las variables del proceso tienen prioridad sobre los archivos env.
    const { status, stderr } = spawnSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/catalog/cli.ts", "cuenta", CORREO],
      {
        encoding: "utf8",
        input: `${CLAVE}\n${CLAVE}\n`,
        env: {
          ...process.env,
          ...LOCAL,
          SUPABASE_URL: "https://proyecto.example.com",
        },
      },
    );

    expect(status).toBe(1);
    expect(stderr).toContain("SUPABASE_URL debe apuntar al equipo local");
    expect(stderr).not.toContain("Contraseña");
  });
});

describe("la lectura oculta", () => {
  function terminal(esTerminal: boolean) {
    const entrada = Object.assign(new PassThrough(), {
      isTTY: esTerminal,
      setRawMode: () => {},
    });
    const salida = new PassThrough();
    let escrito = "";
    salida.on("data", (parte) => (escrito += parte));
    return { entrada, salida, escrito: () => escrito };
  }

  it.each([
    ["en una terminal", true, "\r"],
    ["desde una tubería", false, "\n"],
  ])("devuelve las respuestas sin escribirlas %s", async (_caso, tty, fin) => {
    const { entrada, salida, escrito } = terminal(tty);
    const lectura = leerOculto(["Primera: ", "Segunda: "], entrada, salida);
    entrada.write(`${CLAVE}${fin}otra-${CLAVE}${fin}`);

    expect(await lectura).toEqual([CLAVE, `otra-${CLAVE}`]);
    expect(escrito()).toBe("Primera: \nSegunda: \n");
  });

  it("falla si la entrada termina sin respuesta", async () => {
    const { entrada, salida } = terminal(false);
    const lectura = leerOculto(["Primera: "], entrada, salida);
    entrada.end();

    await expect(lectura).rejects.toThrow("No se ingresó la contraseña");
  });
});
