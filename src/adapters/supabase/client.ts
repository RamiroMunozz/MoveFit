import { createClient } from "@supabase/supabase-js";
import type { SupabaseConfig } from "./config";

const TIMEOUT_MS = 5000;

/**
 * A client that keeps no session, never serves a cached answer and gives up
 * after 5 seconds.
 */
export function createSupabaseClient(
  { url, publishableKey }: SupabaseConfig,
  fetchImpl: typeof fetch = fetch,
) {
  return createClient(url, publishableKey, {
    auth: { persistSession: false },
    // The library retries a timed out read three more times by default.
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
