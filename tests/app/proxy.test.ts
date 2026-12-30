import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSesionClient } from "@/adapters/supabase/sesion";
import { config, proxy } from "@/proxy";
import { CONFIG, servicioFalso, type ServicioFalso } from "./sesion-falsa";

// El proxy solo refresca la sesión y evita mostrar el panel a quien no la tiene.
// Quién es el dueño lo decide abrirPanel.
let servicio: ServicioFalso;

function usar(nuevo: ServicioFalso) {
  servicio = nuevo;
  vi.stubGlobal("fetch", nuevo.fetch);
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", CONFIG.url);
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", CONFIG.publishableKey);
  usar(servicioFalso());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** El encabezado Cookie de una sesión recién iniciada. */
async function cookieDeSesion(): Promise<string> {
  const cookies: { name: string; value: string }[] = [];
  const cliente = createSesionClient(
    CONFIG,
    {
      getAll: () => [],
      setAll: (nuevas) => void cookies.push(...nuevas),
    },
    { secure: false, fetchImpl: servicio.fetch },
  );
  await cliente.auth.signInWithPassword({
    email: "duenio@example.com",
    password: "una-clave-larga",
  });
  return cookies.map(({ name, value }) => `${name}=${value}`).join("; ");
}

function solicitud(
  ruta: string,
  { method = "GET", cookie = "", protocolo = "http" } = {},
) {
  return new NextRequest(`${protocolo}://tienda.test${ruta}`, {
    method,
    headers: cookie ? { cookie } : {},
  });
}

describe("el matcher", () => {
  it.each(["/panel", "/panel/productos", "/panel/productos/1/vista-previa"])(
    "alcanza %s",
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    },
  );

  it.each(["/", "/productos/remera", "/imagenes/store/a.webp", "/panelista"])(
    "no alcanza %s",
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    },
  );
});

describe("sin sesión", () => {
  it.each(["GET", "HEAD"])("redirige un %s al ingreso", async (method) => {
    const respuesta = await proxy(
      solicitud("/panel/productos?pagina=2", { method }),
    );

    expect(respuesta.status).toBe(307);
    expect(respuesta.headers.get("location")).toBe(
      "http://tienda.test/panel/ingresar",
    );
    expect(respuesta.headers.get("cache-control")).toBe("private, no-store");
  });

  it("deja ver el ingreso", async () => {
    const respuesta = await proxy(solicitud("/panel/ingresar"));

    expect(respuesta.headers.get("location")).toBeNull();
    expect(respuesta.headers.get("x-middleware-next")).toBe("1");
    expect(respuesta.headers.get("cache-control")).toBe("private, no-store");
  });

  it("no redirige un POST: responde la acción", async () => {
    const respuesta = await proxy(
      solicitud("/panel/productos", { method: "POST" }),
    );

    expect(respuesta.headers.get("location")).toBeNull();
    expect(respuesta.headers.get("x-middleware-next")).toBe("1");
    expect(respuesta.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("con sesión", () => {
  it("deja pasar sin redirigir y sin guardar la respuesta", async () => {
    const cookie = await cookieDeSesion();

    const respuesta = await proxy(solicitud("/panel/productos", { cookie }));

    expect(respuesta.headers.get("location")).toBeNull();
    expect(respuesta.headers.get("x-middleware-next")).toBe("1");
    expect(respuesta.headers.get("cache-control")).toBe("private, no-store");
    expect(respuesta.cookies.getAll()).toEqual([]);
  });

  it.each([
    ["http", false],
    ["https", true],
  ])(
    "renueva la sesión vencida en la solicitud y la respuesta, sobre %s",
    async (protocolo, secure) => {
      usar(servicioFalso({ vigencia: -60 }));
      const cookie = await cookieDeSesion();

      const respuesta = await proxy(
        solicitud("/panel/productos", { cookie, protocolo }),
      );

      const [nueva] = respuesta.cookies.getAll();
      expect(nueva).toMatchObject({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      });
      expect(Boolean(nueva!.secure)).toBe(secure);
      expect(cookie).not.toContain(nueva!.value);
      // La página que se dibuja ya recibe la sesión renovada.
      expect(
        respuesta.headers.get("x-middleware-request-cookie"),
      ).toContain(nueva!.value);
      expect(respuesta.headers.get("cache-control")).toBe("private, no-store");
      expect(respuesta.headers.get("pragma")).toBe("no-cache");
    },
  );

  it("respeta el protocolo que informa un proxy delante", async () => {
    usar(servicioFalso({ vigencia: -60 }));
    const cookie = await cookieDeSesion();
    const pedido = solicitud("/panel/productos", { cookie });
    pedido.headers.set("x-forwarded-proto", "https");

    const respuesta = await proxy(pedido);

    expect(respuesta.cookies.getAll()[0]!.secure).toBe(true);
  });
});
