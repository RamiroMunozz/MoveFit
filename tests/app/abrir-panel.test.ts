import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSesionClient } from "@/adapters/supabase/sesion";
import { abrirPanel } from "@/composition/panel";
import {
  CONFIG,
  CORREO,
  servicioFalso,
  USUARIO,
  type ServicioFalso,
} from "./sesion-falsa";

// La barrera del panel: sin ser el dueño no se entrega nada. Se reemplazan las
// cookies y los encabezados de Next.js y la red; lo demás es real.
const next = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  escritas: [] as {
    name: string;
    value: string;
    options: Record<string, unknown>;
  }[],
  protocolo: "http",
  soloLectura: false,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () =>
      [...next.cookies].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string, options: Record<string, unknown>) => {
      // Así responde Next.js durante el dibujado de una página.
      if (next.soloLectura) throw new Error("Cookies can only be modified");
      next.escritas.push({ name, value, options });
      next.cookies.set(name, value);
    },
  }),
  headers: async () => new Headers({ "x-forwarded-proto": next.protocolo }),
}));

const INGRESO = expect.objectContaining({
  digest: expect.stringContaining("NEXT_REDIRECT;replace;/panel/ingresar;"),
});

// Los repositorios del panel solo llegan junto con la verificación.
const CATALOGO = expect.objectContaining({
  listar: expect.any(Function),
  guardar: expect.any(Function),
});

let servicio: ServicioFalso;

/** Ingresa como lo hará la pantalla de ingreso y conserva las cookies. */
async function ingresar({ secure = false } = {}) {
  const cliente = createSesionClient(
    CONFIG,
    {
      getAll: () => [],
      setAll: (cookies) => {
        for (const cookie of cookies) {
          next.escritas.push(cookie);
          next.cookies.set(cookie.name, cookie.value);
        }
      },
    },
    { secure, fetchImpl: servicio.fetch },
  );
  const { error } = await cliente.auth.signInWithPassword({
    email: "duenio@example.com",
    password: "una-clave-larga",
  });
  expect(error).toBeNull();
}

function usar(nuevo: ServicioFalso) {
  servicio = nuevo;
  vi.stubGlobal("fetch", nuevo.fetch);
}

beforeEach(() => {
  next.cookies.clear();
  next.escritas.length = 0;
  next.protocolo = "http";
  next.soloLectura = false;
  vi.stubEnv("SUPABASE_URL", CONFIG.url);
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", CONFIG.publishableKey);
  usar(servicioFalso());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("abrirPanel", () => {
  it("entrega el panel al dueño", async () => {
    await ingresar();

    await expect(abrirPanel()).resolves.toEqual({
      usuarioId: USUARIO,
      correo: CORREO,
      catalogo: CATALOGO,
    });
  });

  it("manda al ingreso a quien no tiene sesión, sin consultar nada", async () => {
    await expect(abrirPanel()).rejects.toEqual(INGRESO);
    expect(servicio.pedidos).toEqual([]);
  });

  it("manda al ingreso a una cuenta que no es la del dueño", async () => {
    servicio.esDueno = false;
    await ingresar();

    await expect(abrirPanel()).rejects.toEqual(INGRESO);
    expect(servicio.pedidos).toContain("/rest/v1/rpc/es_dueno");
  });

  it("deja de entregar el panel al dueño retirado, con la misma sesión", async () => {
    await ingresar();
    await abrirPanel();

    servicio.esDueno = false;

    await expect(abrirPanel()).rejects.toEqual(INGRESO);
  });

  it("manda al ingreso ante una cookie de sesión que no se puede leer", async () => {
    await ingresar();
    for (const nombre of next.cookies.keys()) {
      next.cookies.set(nombre, "base64-bm8tZXMtdW5hLXNlc2lvbg");
    }
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(abrirPanel()).rejects.toEqual(INGRESO);
    aviso.mockRestore();
  });

  it("no entrega el panel si no se puede preguntar quién es el dueño", async () => {
    await ingresar();
    const falso = servicio.fetch;
    vi.stubGlobal("fetch", (async (entrada, opciones) =>
      String(entrada).includes("es_dueno")
        ? Response.json({ message: "sin respuesta" }, { status: 500 })
        : falso(entrada, opciones)) satisfies typeof fetch);

    await expect(abrirPanel()).rejects.toThrow(
      "No se pudo verificar al dueño",
    );
  });
});

describe("las cookies de la sesión", () => {
  it.each([
    ["HTTP", false],
    ["HTTPS", true],
  ])("se escriben protegidas sobre %s", async (_protocolo, secure) => {
    await ingresar({ secure });

    expect(next.escritas.length).toBeGreaterThan(0);
    for (const { options } of next.escritas) {
      expect(options).toMatchObject({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure,
      });
    }
  });

  it.each([
    ["http", false],
    ["https", true],
  ])(
    "abrirPanel las renueva según el protocolo %s",
    async (protocolo, secure) => {
      usar(servicioFalso({ vigencia: -60 }));
      await ingresar();
      next.escritas.length = 0;
      next.protocolo = protocolo;

      await abrirPanel();

      expect(next.escritas.length).toBeGreaterThan(0);
      for (const { options } of next.escritas) {
        expect(options).toMatchObject({ httpOnly: true, secure });
      }
    },
  );

  it("abre el panel aunque la página no permita escribir cookies", async () => {
    usar(servicioFalso({ vigencia: -60 }));
    await ingresar();
    next.soloLectura = true;

    await expect(abrirPanel()).resolves.toEqual({
      usuarioId: USUARIO,
      correo: CORREO,
      catalogo: CATALOGO,
    });
    expect(servicio.pedidos).toContain(
      "/auth/v1/token?grant_type=refresh_token",
    );
  });
});
