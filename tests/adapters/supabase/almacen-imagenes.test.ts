import { describe, expect, it } from "vitest";
import { crearAlmacenImagenes } from "@/adapters/supabase/almacen-imagenes";
import { createSupabaseClient } from "@/adapters/supabase/client";

// Storage se simula en la red, así el cliente real interpreta las respuestas.
function almacenQueResponde(responder: () => Promise<Response>) {
  return crearAlmacenImagenes(
    createSupabaseClient(
      { url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_x" },
      responder,
    ),
  );
}

// Storage responde 400 y pone el estado real en el cuerpo.
const storageError = (statusCode: string, message: string) =>
  almacenQueResponde(async () =>
    Response.json({ statusCode, error: "error", message }, { status: 400 }),
  );

describe("lectura de una imagen", () => {
  it("devuelve el contenido y su tipo", async () => {
    const almacen = almacenQueResponde(
      async () =>
        new Response("contenido", { headers: { "Content-Type": "image/webp" } }),
    );

    const imagen = await almacen.leer("sample/a.webp");

    expect(imagen?.tipoContenido).toBe("image/webp");
    await expect(imagen?.contenido.text()).resolves.toBe("contenido");
  });

  it("devuelve null cuando no está almacenada o no es visible", async () => {
    const almacen = storageError("404", "Object not found");

    await expect(almacen.leer("sample/a.png")).resolves.toBeNull();
  });

  // Un bucket ausente es un error de instalación, no una imagen desconocida.
  it.each([
    ["404", "Bucket not found"],
    ["403", "Unauthorized"],
    ["500", "Internal Server Error"],
  ])("rechaza ante el error %s %s", async (statusCode, message) => {
    const almacen = storageError(statusCode, message);

    await expect(almacen.leer("sample/a.png")).rejects.toThrow(message);
  });

  it("rechaza cuando no se puede alcanzar Storage", async () => {
    const almacen = almacenQueResponde(async () => {
      throw new TypeError("fetch failed");
    });

    await expect(almacen.leer("sample/a.png")).rejects.toThrow("fetch failed");
  });
});
