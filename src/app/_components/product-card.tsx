import Link from "next/link";
import type { CSSProperties } from "react";
import { listingPrice, productAvailability } from "@/domain/catalog/listing";
import { formatArs } from "@/domain/catalog/money";
import type { Product } from "@/domain/catalog/product";
import { ImagenDeProducto } from "./galeria-producto";
import { Inclinable } from "./inclinable";
import { Marca } from "./marca";

export function ProductCard({
  product,
  nivel: Titulo = "h2",
}: {
  product: Product;
  /** El nivel del título: "h3" cuando la tarjeta va bajo un título de sección. */
  nivel?: "h2" | "h3";
}) {
  const { amount, from } = listingPrice(product);
  const soldOut = productAvailability(product) === "out-of-stock";
  const precio = formatArs(amount);

  return (
    <Inclinable className="h-full">
      <article className="relative">
        <div className="placa relative aspect-square bg-surface-muted p-4 sm:p-6">
          <ImagenDeProducto product={product} />
          {soldOut ? (
            <p className="sello absolute bottom-2 left-2 bg-ink py-0.5 pr-5 pl-2 text-sm font-semibold text-surface [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
              Sin stock
            </p>
          ) : null}
        </div>
        <Titulo className="mt-3 text-base leading-snug font-medium">
          {/* Se extiende sobre la tarjeta, así la imagen y el precio también lo abren. */}
          <Link
            href={`/productos/${product.slug}`}
            className="after:absolute after:-inset-1.5 focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-accent"
          >
            {product.name}
          </Link>
        </Titulo>
        <Marca marca={product.marca} className="mt-0.5 text-sm" />
        <p data-precio className="mt-1 tabular-nums [container-type:inline-size]">
          {from ? (
            <span className="text-sm font-medium text-ink-muted">Desde </span>
          ) : null}
          <span
            className="titulo monto [--tope:1.25rem] sm:[--tope:1.5rem]"
            style={{ "--letras": precio.length } as CSSProperties}
          >
            {precio}
          </span>
        </p>
      </article>
    </Inclinable>
  );
}
