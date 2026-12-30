// Antes de cada solicitud al panel: renueva la sesión, impide guardar la
// respuesta y lleva al ingreso a quien no tiene sesión. No es la barrera: quién
// es el dueño lo decide abrirPanel en cada página y acción.

import { NextResponse, type NextRequest } from "next/server";
import { readSupabaseConfig } from "@/adapters/supabase/config";
import {
  createSesionClient,
  esHttps,
  type CookieDeSesion,
} from "@/adapters/supabase/sesion";
import { RUTA_INGRESO } from "@/composition/rutas-panel";

export const config = { matcher: "/panel/:path*" };

export async function proxy(request: NextRequest) {
  const renovadas: CookieDeSesion[] = [];
  const encabezados: Record<string, string> = {};
  const client = createSesionClient(
    readSupabaseConfig(process.env),
    {
      getAll: () => request.cookies.getAll(),
      setAll: (nuevas, propios) => {
        // La página que se dibuja después lee las cookies de la solicitud.
        for (const { name, value } of nuevas) request.cookies.set(name, value);
        renovadas.push(...nuevas);
        Object.assign(encabezados, propios);
      },
    },
    {
      secure: esHttps(
        request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol,
      ),
    },
  );
  const { data: sesion } = await client.auth.getClaims();

  // Un POST sigue: responde la acción, que vuelve a comprobar al dueño.
  const redirigir =
    !sesion &&
    (request.method === "GET" || request.method === "HEAD") &&
    request.nextUrl.pathname !== RUTA_INGRESO;
  const response = redirigir
    ? NextResponse.redirect(new URL(RUTA_INGRESO, request.url))
    : NextResponse.next({ request });

  for (const { name, value, options } of renovadas) {
    response.cookies.set(name, value, options);
  }
  for (const [nombre, valor] of Object.entries(encabezados)) {
    response.headers.set(nombre, valor);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
