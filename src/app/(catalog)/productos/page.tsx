import type { Metadata } from "next";
import { ProductGrid } from "@/app/_components/product-grid";
import { getCatalog } from "@/composition/catalog";

export const metadata: Metadata = { title: "Productos" };

export default async function ProductsPage() {
  const catalog = await getCatalog();
  const products = await catalog.listProducts();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16 sm:px-6">
      <h1 className="titulo mb-5 text-3xl">Productos</h1>
      <ProductGrid products={products} />
    </main>
  );
}
