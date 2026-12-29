import Image from "next/image";
import { listingPrice, productAvailability } from "@/domain/catalog/listing";
import { formatArs } from "@/domain/catalog/money";
import type { Product } from "@/domain/catalog/product";

export function ProductCard({ product }: { product: Product }) {
  const { amount, from } = listingPrice(product);
  const soldOut = productAvailability(product) === "out-of-stock";

  return (
    <article>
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
      <h2 className="mt-3 text-lg leading-snug font-bold">{product.name}</h2>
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
