// El cliente con la sesión del dueño. Solo se usa en el servidor: la sesión vive
// en cookies que el navegador no puede leer.

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchConLimite } from "./client";
import type { SupabaseConfig } from "./config";

export interface CookieDeSesion {
  readonly name: string;
  readonly value: string;
  readonly options: CookieOptions;
}

export interface CookiesDeSesion {
  getAll(): { name: string; value: string }[];
  /** Los encabezados impiden que un intermediario guarde la respuesta. */
  setAll(
    cookies: CookieDeSesion[],
    encabezados: Record<string, string>,
  ): void;
}

/**
 * Si la solicitud llegó por HTTPS, según "x-forwarded-proto" o el protocolo de
 * la dirección. Con varios intermediarios cuenta el primero, el del navegador.
 */
export function esHttps(protocolo: string | null): boolean {
  return protocolo?.split(",")[0]?.trim().replace(/:$/, "") === "https";
}

/**
 * Un cliente para una sola solicitud. No debe reutilizarse: guarda la sesión de
 * quien la hizo.
 */
export function createSesionClient(
  { url, publishableKey }: SupabaseConfig,
  cookies: CookiesDeSesion,
  { secure, fetchImpl }: { secure: boolean; fetchImpl?: typeof fetch },
): SupabaseClient {
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => cookies.getAll(),
      // La librería las deja legibles por JavaScript, así que se fuerzan aquí.
      setAll: (nuevas, encabezados) =>
        cookies.setAll(
          nuevas.map(({ name, value, options }) => ({
            name,
            value,
            options: {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              path: "/",
              secure,
            },
          })),
          encabezados,
        ),
    },
    db: { retry: false },
    global: { fetch: fetchConLimite(fetchImpl) },
  });
}

/**
 * El dueño de la sesión, o null si no hay sesión o es de otra cuenta. La base
 * decide quién es el dueño en cada llamada. Si no puede responder, lanza: nunca
 * concede el acceso ante la duda.
 */
export async function verificarDueno(
  client: SupabaseClient,
): Promise<{ usuarioId: string; correo: string } | null> {
  const { data: verificada } = await client.auth.getClaims();
  if (!verificada) return null;

  const { data, error } = await client.rpc("es_dueno");
  if (error) {
    throw new Error(`No se pudo verificar al dueño: ${error.message}`, {
      cause: error,
    });
  }
  if (data !== true) return null;
  const { sub, email } = verificada.claims;
  return { usuarioId: sub, correo: email ?? "" };
}
