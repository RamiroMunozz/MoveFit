import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/domain/catalog/product";
import { CHIP, IDLE, SELECTED } from "./chip";
import { hrefProducto } from "./href-producto";

/**
 * La imagen de un producto en la posición pedida, desde 1, o el marcador de
 * posición cuando no tiene ninguna. Si falta el archivo, el navegador muestra
 * el texto alternativo dentro del mismo espacio.
 */
export function ImagenDeProducto({
  product,
  posicion = 1,
  loading,
}: {
  product: Product;
  posicion?: number;
  loading?: "eager";
}) {
  const imagen = product.imagenes[posicion - 1];
  const className = "h-full w-full object-contain";

  if (!imagen) {
    return (
      <Image
        src="/placeholder-producto.svg"
        alt={`Imagen de muestra de ${product.name}`}
        width={600}
        height={600}
        loading={loading}
        className={className}
      />
    );
  }

  const descripcion = imagen.textoAlternativo;

  return (
    <Image
      // Un elemento nuevo por archivo: no queda la anterior mientras carga.
      key={imagen.ruta}
      src={`/imagenes/${imagen.ruta}`}
      alt={
        descripcion
          ? `${product.name}: ${descripcion}`
          : `${product.name}, imagen ${posicion} de ${product.imagenes.length}`
      }
      width={800}
      height={600}
      loading={loading}
      className={className}
      // next/image pinta transparente el texto alternativo y no lo restituye si
      // el archivo falta antes de que la página cargue su JavaScript.
      style={{ color: "inherit" }}
    />
  );
}

/** Un enlace por imagen, así funciona sin JavaScript. */
export function ControlesDeImagen({
  slug,
  total,
  elegida,
  variante,
}: {
  slug: string;
  total: number;
  elegida: number;
  variante: string;
}) {
  if (total < 2) return null;

  return (
    <div role="group" aria-label="Imágenes" className="mt-3 flex flex-wrap gap-3">
      {Array.from({ length: total }, (_, indice) => indice + 1).map(
        (posicion) => (
          <Link
            key={posicion}
            href={hrefProducto(slug, { variante, imagen: posicion })}
            replace
            scroll={false}
            prefetch={false}
            aria-label={`Imagen ${posicion} de ${total}`}
            aria-current={posicion === elegida ? "true" : undefined}
            className={`${CHIP} ${posicion === elegida ? SELECTED : IDLE}`}
          >
            {posicion}
          </Link>
        ),
      )}
    </div>
  );
}
