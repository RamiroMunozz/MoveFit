import Image from "next/image";
import Link from "next/link";
import { listingPrice, productAvailability } from "@/domain/catalog/listing";
import { formatArs } from "@/domain/catalog/money";
import type { Product } from "@/domain/catalog/product";
import { Marca } from "./marca";

export function ProductCard({ product }: { product: Product }) {
  const { amount, from } = listingPrice(product);
  const soldOut = productAvailability(product) === "out-of-stock";

  return (
    <article className="relative">
      <div className="relative aspect-4/3 rounded-card bg-surface-muted p-6">
        <Image
          src="/placeholder-producto.svg"
          alt={`Imagen de muestra de ${product.name}`}
          width={400}
          height={400}
          className="h-full w-full object-contain"
        />
        {soldOut ? (
          <p className="absolute bottom-3 left-3 rounded-md bg-ink px-3 py-1 text-base font-bold text-surface">
            Sin stock
          </p>
        ) : null}
      </div>
      <h2 className="mt-3 text-lg leading-snug font-bold">
        {/* Se extiende sobre la tarjeta, así la imagen y el precio también lo abren. */}
        <Link
          href={`/productos/${product.slug}`}
          className="after:absolute after:-inset-2 after:rounded-card focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent"
        >
          {product.name}
        </Link>
      </h2>
      <Marca marca={product.marca} className="mt-1 text-base" />
      <p className="mt-1 tabular-nums">
        {from ? (
          <span className="text-base font-medium text-ink-muted">Desde </span>
        ) : null}
        <span className="text-3xl font-black tracking-tight">
          {formatArs(amount)}
        </span>
      </p>
    </article>
  );
}
