// Los archivos de las imágenes en Storage, del catálogo ficticio y de la demo.
// Cada uno se llama como el SHA-256 de su contenido.

import { readFile } from "node:fs/promises";
import { extname, join, posix } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { CatalogSeed } from "@/domain/catalog/record";
import type { LocalEnv } from "./env";
import type { Sql } from "./store";

// Relativa a la raíz del proyecto, desde donde se ejecutan los comandos.
const CARPETA_MUESTRA = join("scripts", "catalog", "imagenes-muestra");

const TIPOS: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

// Escribir en Storage necesita la clave secreta.
function abrirBucket({ supabaseUrl, secretKey }: LocalEnv) {
  return createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false },
  }).storage.from("imagenes-producto");
}

/**
 * Guarda las fotos de la demo: cada ruta de Storage con su archivo local. Anota
 * en "nuevas" las que no estaban, para poder quitarlas si la carga falla.
 */
export async function subirFotosDemo(
  env: LocalEnv,
  fotos: ReadonlyMap<string, string>,
  nuevas: string[],
): Promise<void> {
  const bucket = abrirBucket(env);
  for (const [ruta, local] of fotos) {
    const { error } = await bucket.upload(ruta, await readFile(local), {
      contentType: TIPOS[extname(ruta)],
    });
    // El nombre es el hash del contenido: un archivo guardado ya es correcto.
    if (!error) {
      nuevas.push(ruta);
    } else if (!("statusCode" in error && error.statusCode === "409")) {
      throw new Error(`No se pudo guardar la foto ${local}: ${error.message}`);
    }
  }
}

/** Borra los archivos demo que ningún registro de imagen usa. */
export async function borrarFotosSinUso(
  env: LocalEnv,
  sql: Sql,
): Promise<void> {
  const rows = await sql`
    select name from storage.objects
    where bucket_id = 'imagenes-producto' and name like 'demo/%'
      and name not in (select ruta from public.imagenes_producto)`;
  await borrarFotos(
    env,
    rows.map((row) => row.name as string),
  );
}

export async function borrarFotos(
  env: LocalEnv,
  rutas: string[],
): Promise<void> {
  if (rutas.length === 0) return;
  const { error } = await abrirBucket(env).remove(rutas);
  if (error) {
    throw new Error(`No se pudieron borrar fotos sin uso: ${error.message}`);
  }
}

/**
 * Guarda en Storage los archivos que indica el catálogo ficticio. Reemplaza el
 * que ya tenga ese nombre: un reinicio borra las filas de Storage y deja los
 * archivos, así que volver a subirlos tiene que funcionar.
 */
export async function subirImagenesMuestra(
  env: LocalEnv,
  seed: CatalogSeed,
): Promise<void> {
  const bucket = abrirBucket(env);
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
