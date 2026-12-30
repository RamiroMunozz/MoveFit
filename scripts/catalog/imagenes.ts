// Los archivos de las imágenes del catálogo ficticio. Cada uno se llama como el
// SHA-256 de su contenido.

import { readFile } from "node:fs/promises";
import { join, posix } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { CatalogSeed } from "@/domain/catalog/record";
import type { LocalEnv } from "./env";

// Relativa a la raíz del proyecto, desde donde se ejecutan los comandos.
const CARPETA_MUESTRA = join("scripts", "catalog", "imagenes-muestra");

/**
 * Guarda en Storage los archivos que indica el catálogo ficticio. Reemplaza el
 * que ya tenga ese nombre: un reinicio borra las filas de Storage y deja los
 * archivos, así que volver a subirlos tiene que funcionar.
 */
export async function subirImagenesMuestra(
  { supabaseUrl, secretKey }: LocalEnv,
  seed: CatalogSeed,
): Promise<void> {
  const bucket = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false },
  }).storage.from("imagenes-producto");
  const rutas = seed.products.flatMap((product) =>
    product.imagenes.map((imagen) => imagen.ruta),
  );

  for (const ruta of rutas) {
    const contenido = await readFile(
      join(CARPETA_MUESTRA, posix.basename(ruta)),
    );
    const { error } = await bucket.upload(ruta, contenido, {
      contentType: "image/png",
      upsert: true,
    });
    if (error) {
      throw new Error(`No se pudo guardar la imagen ${ruta}: ${error.message}`);
    }
  }
}
