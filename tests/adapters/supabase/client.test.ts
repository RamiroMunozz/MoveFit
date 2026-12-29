import { afterEach, describe, expect, it, vi } from "vitest";
import { createSupabaseClient } from "@/adapters/supabase/client";

const config = {
  url: "http://127.0.0.1:54321",
  publishableKey: "sb_publishable_fixture",
};

function recordingFetch(answer = () => Promise.resolve(Response.json([]))) {
  const calls: { path: string; init: RequestInit }[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ path: new URL(String(input)).pathname, init: init ?? {} });
    return answer();
  };
  return { calls, fetchImpl };
}

afterEach(() => vi.restoreAllMocks());

describe("createSupabaseClient", () => {
  it.each([
    [
      "la base de datos",
      "/rest/v1/products",
      (client: ReturnType<typeof createSupabaseClient>) =>
        client.from("products").select("slug"),
    ],
    [
      "Storage",
      "/storage/v1/object/images/a.png",
      (client: ReturnType<typeof createSupabaseClient>) =>
        client.storage.from("images").download("a.png"),
    ],
  ])("envía las llamadas de %s sin caché, con un límite de 5 s", async (_, path, call) => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const { calls, fetchImpl } = recordingFetch();

    await call(createSupabaseClient(config, fetchImpl));

    expect(calls.map((c) => c.path)).toEqual([path]);
    expect(calls[0]?.init.cache).toBe("no-store");
    expect(timeout).toHaveBeenCalledWith(5000);
    expect(calls[0]?.init.signal).toBe(timeout.mock.results[0]?.value);
  });

  // Reintentar tras expirar haría esperar al visitante varias veces el límite.
  it("no reintenta una llamada a la base de datos que falla", async () => {
    const { calls, fetchImpl } = recordingFetch(() =>
      Promise.reject(new DOMException("Timed out.", "TimeoutError")),
    );

    const { error } = await createSupabaseClient(config, fetchImpl)
      .from("products")
      .select("slug");

    expect(error?.message).toContain("Timed out.");
    expect(calls).toHaveLength(1);
  });
});
