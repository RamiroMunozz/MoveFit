import { describe, expect, it } from "vitest";
import { readSupabaseConfig } from "@/adapters/supabase/config";

const URL_VALUE = "http://127.0.0.1:54321";
const KEY_VALUE = "sb_publishable_fixture";

function messageOf(source: Record<string, string | undefined>): string {
  try {
    readSupabaseConfig(source);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("Se esperaba que readSupabaseConfig lanzara un error.");
}

describe("readSupabaseConfig", () => {
  it("devuelve la URL y la clave publicable", () => {
    const source = {
      SUPABASE_URL: URL_VALUE,
      SUPABASE_PUBLISHABLE_KEY: KEY_VALUE,
    };

    expect(readSupabaseConfig(source)).toEqual({
      url: URL_VALUE,
      publishableKey: KEY_VALUE,
    });
  });

  it.each([
    ["SUPABASE_URL", { SUPABASE_PUBLISHABLE_KEY: KEY_VALUE }, KEY_VALUE],
    [
      "SUPABASE_PUBLISHABLE_KEY",
      { SUPABASE_URL: URL_VALUE, SUPABASE_PUBLISHABLE_KEY: "  " },
      URL_VALUE,
    ],
    [
      "SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY",
      {},
      "sb_publishable_fixture",
    ],
  ])("nombra %s como faltante, sin valores", (names, source, value) => {
    const message = messageOf(source);

    expect(message).toBe(`Faltan variables de entorno: ${names}.`);
    expect(message).not.toContain(value);
  });

  it("rechaza una clave secreta como clave publicable, sin mostrarla", () => {
    const message = messageOf({
      SUPABASE_URL: URL_VALUE,
      SUPABASE_PUBLISHABLE_KEY: "sb_secret_fixture",
    });

    expect(message).toContain("SUPABASE_PUBLISHABLE_KEY");
    expect(message).not.toContain("fixture");
  });
});
