// Lo que la aplicación necesita para leer el catálogo. Nunca toma una clave secreta.

export interface SupabaseConfig {
  readonly url: string;
  readonly publishableKey: string;
}

/** Lee la configuración solo cuando se pide, así la compilación no la necesita. */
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
    throw new Error(`Faltan variables de entorno: ${missing.join(", ")}.`);
  }
  if (publishableKey.startsWith("sb_secret_")) {
    throw new Error("SUPABASE_PUBLISHABLE_KEY contiene una clave secreta.");
  }
  return { url, publishableKey };
}
