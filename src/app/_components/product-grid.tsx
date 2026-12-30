import type { Product } from "@/domain/catalog/product";
import { ProductCard } from "./product-card";

export function ProductGrid({ products }: { products: readonly Product[] }) {
  if (products.length === 0) {
    return (
      <p className="text-lg text-ink-muted">No hay productos para mostrar.</p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-4">
      {products.map((product) => (
        <li key={product.slug} className="min-w-0 [perspective:900px]">
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
