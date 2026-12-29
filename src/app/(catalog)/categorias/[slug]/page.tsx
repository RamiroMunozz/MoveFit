import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CategoryNav } from "@/app/_components/category-nav";
import { ProductGrid } from "@/app/_components/product-grid";
import { getCatalog } from "@/composition/catalog";

// Shared by the metadata and the page. Nothing may stream before this call, or
// the response status is already 200: no loading.tsx or <Suspense> above it.
const loadCategory = cache(async (slug: string) => {
  const catalog = await getCatalog();
  const categories = await catalog.listCategories();
  const category = categories.find((entry) => entry.slug === slug);
  if (!category) {
    notFound();
  }
  return { catalog, categories, category };
});

export async function generateMetadata({
  params,
}: PageProps<"/categorias/[slug]">): Promise<Metadata> {
  const { category } = await loadCategory((await params).slug);

  return { title: category.name };
}

export default async function CategoryPage({
  params,
}: PageProps<"/categorias/[slug]">) {
  const { catalog, categories, category } = await loadCategory(
    (await params).slug,
  );
  const products = await catalog.listProducts({ categorySlug: category.slug });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-16 sm:px-6">
      <CategoryNav categories={categories} currentSlug={category.slug} />
      <h1 className="mb-6 text-3xl font-extrabold tracking-tight">
        {category.name}
      </h1>
      <ProductGrid products={products} />
    </main>
  );
}
