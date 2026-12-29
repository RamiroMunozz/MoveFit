import { createClient } from "@supabase/supabase-js";
import type { SupabaseConfig } from "./config";

const TIMEOUT_MS = 5000;

/**
 * Un cliente que no conserva sesión, nunca entrega respuestas en caché y
 * abandona a los 5 segundos.
 */
export function createSupabaseClient(
  { url, publishableKey }: SupabaseConfig,
  fetchImpl: typeof fetch = fetch,
) {
  return createClient(url, publishableKey, {
    auth: { persistSession: false },
    // Por defecto, la librería reintenta tres veces una lectura que expiró.
    db: { retry: false },
    global: {
      fetch: (input, init) => {
        const timeout = AbortSignal.timeout(TIMEOUT_MS);
        return fetchImpl(input, {
          ...init,
          cache: "no-store",
          signal: init?.signal
            ? AbortSignal.any([init.signal, timeout])
            : timeout,
        });
      },
    },
  });
}
