import type { SupabaseClient } from "@supabase/supabase-js";
import type { AlmacenImagenes } from "@/domain/catalog/repository";

/** El bucket privado que crea la migración de imágenes. */
const BUCKET = "imagenes-producto";

export function crearAlmacenImagenes(client: SupabaseClient): AlmacenImagenes {
  return {
    async leer(ruta) {
      const { data, error } = await client.storage.from(BUCKET).download(ruta);
      if (error) {
        // Storage no distingue lo oculto de lo inexistente. El mensaje se
        // compara porque un bucket ausente también informa el estado 404.
        if (error.message === "Object not found") return null;
        throw new Error(`No se pudo leer la imagen: ${error.message}`, {
          cause: error,
        });
      }
      return { contenido: data, tipoContenido: data.type };
    },
  };
}
