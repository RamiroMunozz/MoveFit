// What the application needs to read the catalog. It never takes a secret key.

export interface SupabaseConfig {
  readonly url: string;
  readonly publishableKey: string;
}

/** Reads the configuration when asked, so that a build needs none. */
export function readSupabaseConfig(
  source: Readonly<Record<string, string | undefined>>,
): SupabaseConfig {
  const url = source.SUPABASE_URL?.trim();
  const publishableKey = source.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) {
    const missing = [
      !url && "SUPABASE_URL",
      !publishableKey && "SUPABASE_PUBLISHABLE_KEY",
    ].filter(Boolean);
    throw new Error(`Missing environment variables: ${missing.join(", ")}.`);
  }
  if (publishableKey.startsWith("sb_secret_")) {
    throw new Error("SUPABASE_PUBLISHABLE_KEY holds a secret key.");
  }
  return { url, publishableKey };
}
