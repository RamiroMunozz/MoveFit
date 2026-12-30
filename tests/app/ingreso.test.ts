import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ingresar, salir } from "@/app/panel/ingresar/acciones";
import { CONFIG, CORREO, servicioFalso, type ServicioFalso } from "./sesion-falsa";

// Las acciones de ingreso y salida. Se reemplazan las cookies y los encabezados
// de Next.js y la red; lo demás es real.
const next = vi.hoisted(() => ({ cookies: new Map<string, string>() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...next.cookies].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void next.cookies.set(name, value),
  }),
  headers: async () => new Headers({ "x-forwarded-proto": "http" }),
}));

const RECHAZO = "El correo o la contraseña no son correctos.";
const SIN_SERVICIO = "No se pudo ingresar. Pruebe de nuevo en unos minutos.";

const haciaRuta = (ruta: string) =>
  expect.objectContaining({
    digest: expect.stringContaining(`NEXT_REDIRECT;replace;${ruta};`),
  });

let servicio: ServicioFalso;

function formulario(correo: string, contrasena: string): FormData {
  const datos = new FormData();
  datos.set("correo", correo);
  datos.set("contrasena", contrasena);
  return datos;
}

const intentar = (correo = CORREO, contrasena = "una-clave-larga") =>
  ingresar({}, formulario(correo, contrasena));

/** Los valores de las cookies que todavía guardan algo. */
const sesionGuardada = () => [...next.cookies.values()].filter(Boolean);

beforeEach(() => {
  next.cookies.clear();
  vi.stubEnv("SUPABASE_URL", CONFIG.url);
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", CONFIG.publishableKey);
  servicio = servicioFalso();
  vi.stubGlobal("fetch", servicio.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("ingresar", () => {
  it("lleva al panel al dueño y conserva su sesión", async () => {
    await expect(intentar()).rejects.toEqual(haciaRuta("/panel"));

    expect(sesionGuardada()).not.toEqual([]);
  });

  it.each([
    ["una contraseña incorrecta", CORREO],
    ["un correo inexistente", "nadie@example.com"],
  ])("responde con el mismo mensaje ante %s", async (_caso, correo) => {
    servicio.rechazoDeIngreso = { status: 400, code: "invalid_credentials" };

    await expect(intentar(correo)).resolves.toEqual({
      error: RECHAZO,
      correo,
    });
    expect(sesionGuardada()).toEqual([]);
  });

  it("no revela que la cuenta existe aunque falte confirmarla", async () => {
    servicio.rechazoDeIngreso = { status: 400, code: "email_not_confirmed" };

    await expect(intentar()).resolves.toMatchObject({ error: RECHAZO });
  });

  it("cierra la sesión de otra cuenta y responde el mismo mensaje", async () => {
    servicio.esDueno = false;

    await expect(intentar()).resolves.toEqual({
      error: RECHAZO,
      correo: CORREO,
    });
    expect(sesionGuardada()).toEqual([]);
    expect(servicio.pedidos).toContain("/auth/v1/logout?scope=local");
  });

  it.each([
    ["sin correo", "", "una-clave-larga"],
    ["sin contraseña", CORREO, ""],
  ])("rechaza el envío %s sin llamar al servicio", async (_caso, a, b) => {
    await expect(intentar(a, b)).resolves.toMatchObject({ error: RECHAZO });
    expect(servicio.pedidos).toEqual([]);
  });

  it.each([429, 500])(
    "pide probar más tarde si el servicio responde %i",
    async (status) => {
      servicio.rechazoDeIngreso = { status, code: "sin_servicio" };

      await expect(intentar()).resolves.toMatchObject({ error: SIN_SERVICIO });
    },
  );

  it("no deja la sesión abierta si no puede saber quién es el dueño", async () => {
    servicio.esDuenoFalla = true;

    await expect(intentar()).resolves.toMatchObject({ error: SIN_SERVICIO });
    expect(sesionGuardada()).toEqual([]);
  });
});

describe("salir", () => {
  beforeEach(async () => {
    await expect(intentar()).rejects.toEqual(haciaRuta("/panel"));
  });

  it("cierra solo este dispositivo y lleva al ingreso", async () => {
    await expect(salir()).rejects.toEqual(haciaRuta("/panel/ingresar"));

    expect(servicio.pedidos).toContain("/auth/v1/logout?scope=local");
    expect(sesionGuardada()).toEqual([]);
  });

  it("borra las cookies aunque el servicio no responda", async () => {
    servicio.estadoDeSalida = 500;

    await expect(salir()).rejects.toEqual(haciaRuta("/panel/ingresar"));

    expect(sesionGuardada()).toEqual([]);
  });
});
