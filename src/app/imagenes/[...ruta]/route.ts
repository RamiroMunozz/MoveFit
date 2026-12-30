// Las imágenes de productos son privadas: la aplicación las lee con la clave
// publicable, así que la seguridad por filas se aplica a cada una.
import { obtenerAlmacenImagenes } from "@/composition/catalog";

// La misma expresión que exige la base de datos.
const RUTA = /^(store|sample|demo)\/[0-9a-f]{64}\.(jpg|png|webp)$/;

// No dice si la imagen no existe o no es visible.
const noEncontrada = () => new Response(null, { status: 404 });

export async function GET(
  _request: Request,
  { params }: RouteContext<"/imagenes/[...ruta]">,
): Promise<Response> {
  const ruta = (await params).ruta.join("/");
  if (!RUTA.test(ruta)) return noEncontrada();

  // Un fallo se lanza, y Next.js responde 500 sin detalles.
  const almacen = await obtenerAlmacenImagenes();
  const imagen = await almacen.leer(ruta);
  if (!imagen) return noEncontrada();

  return new Response(imagen.contenido, {
    headers: {
      "Content-Type": imagen.tipoContenido,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
