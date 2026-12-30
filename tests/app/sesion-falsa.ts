// Un servicio de autenticación falso para las pruebas sin Docker. Solo se
// reemplaza la red: @supabase/ssr y la librería de Auth son los reales.

export const CONFIG = {
  url: "http://supabase.test",
  publishableKey: "sb_publishable_test",
};

export const USUARIO = "00000000-0000-4000-8000-000000000001";
export const CORREO = "duenio@example.com";

const ahora = () => Math.floor(Date.now() / 1000);

const base64url = (valor: unknown) =>
  Buffer.from(JSON.stringify(valor)).toString("base64url");

/** Un token HS256: la librería lo verifica preguntando al servicio. */
function token(vence: number): string {
  return [
    base64url({ alg: "HS256", typ: "JWT" }),
    base64url({
      sub: USUARIO,
      email: CORREO,
      role: "authenticated",
      exp: vence,
    }),
    base64url("firma"),
  ].join(".");
}

function sesion(vigenciaSegundos: number) {
  const vence = ahora() + vigenciaSegundos;
  return {
    access_token: token(vence),
    token_type: "bearer",
    expires_in: vigenciaSegundos,
    expires_at: vence,
    refresh_token: `refresco-${vence}`,
    user: { id: USUARIO, aud: "authenticated", role: "authenticated" },
  };
}

export interface ServicioFalso {
  /** La respuesta de es_dueno(). */
  esDueno: boolean;
  /** es_dueno() no puede responder. */
  esDuenoFalla: boolean;
  /** Si está, Auth rechaza el ingreso con contraseña. */
  rechazoDeIngreso: { status: number; code: string } | null;
  estadoDeSalida: number;
  /** Las rutas pedidas, en orden. */
  readonly pedidos: string[];
  readonly fetch: typeof fetch;
}

export function servicioFalso({ vigencia = 3600 } = {}): ServicioFalso {
  const pedidos: string[] = [];
  const servicio: ServicioFalso = {
    esDueno: true,
    esDuenoFalla: false,
    rechazoDeIngreso: null,
    estadoDeSalida: 204,
    pedidos,
    fetch: async (entrada) => {
      const url = new URL(
        entrada instanceof Request ? entrada.url : String(entrada),
      );
      pedidos.push(`${url.pathname}${url.search}`);
      if (url.pathname === "/auth/v1/token") {
        // Solo la primera sesión nace con la vigencia pedida.
        const renovada = url.searchParams.get("grant_type") !== "password";
        const rechazo = servicio.rechazoDeIngreso;
        if (!renovada && rechazo) {
          return Response.json(
            { code: rechazo.code, msg: "rechazado" },
            { status: rechazo.status },
          );
        }
        return Response.json(sesion(renovada ? 3600 : vigencia));
      }
      if (url.pathname === "/auth/v1/user") {
        return Response.json(sesion(3600).user);
      }
      if (url.pathname === "/auth/v1/logout") {
        const status = servicio.estadoDeSalida;
        return status === 204
          ? new Response(null, { status })
          : Response.json({ msg: "sin respuesta" }, { status });
      }
      if (url.pathname === "/rest/v1/rpc/es_dueno") {
        return servicio.esDuenoFalla
          ? Response.json({ message: "sin respuesta" }, { status: 500 })
          : Response.json(servicio.esDueno);
      }
      return Response.json({ message: "ruta inesperada" }, { status: 404 });
    },
  };
  return servicio;
}
