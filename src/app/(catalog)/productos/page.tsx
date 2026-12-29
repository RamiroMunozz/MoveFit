import type { Metadata } from "next";
import { CategoryNav } from "@/app/_components/category-nav";
import { ProductGrid } from "@/app/_components/product-grid";
import { getCatalog } from "@/composition/catalog";

export const metadata: Metadata = { title: "Productos" };

export default async function ProductsPage() {
  const catalog = await getCatalog();
  const [categories, products] = await Promise.all([
    catalog.listCategories(),
    catalog.listProducts(),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-16 sm:px-6">
      <CategoryNav categories={categories} />
      <h1 className="mb-6 text-3xl font-extrabold tracking-tight">Productos</h1>
      <ProductGrid products={products} />
    </main>
  );
}
