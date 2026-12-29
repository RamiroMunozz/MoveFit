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
  throw new Error("Expected readSupabaseConfig to throw.");
}

describe("readSupabaseConfig", () => {
  it("returns the URL and the publishable key", () => {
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
  ])("names the missing %s without values", (names, source, value) => {
    const message = messageOf(source);

    expect(message).toBe(`Missing environment variables: ${names}.`);
    expect(message).not.toContain(value);
  });

  it("rejects a secret key as the publishable key, without printing it", () => {
    const message = messageOf({
      SUPABASE_URL: URL_VALUE,
      SUPABASE_PUBLISHABLE_KEY: "sb_secret_fixture",
    });

    expect(message).toContain("SUPABASE_PUBLISHABLE_KEY");
    expect(message).not.toContain("fixture");
  });
});
