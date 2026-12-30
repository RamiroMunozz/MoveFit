import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NavSubcategorias } from "@/app/_components/nav-subcategorias";
import { ProductGrid } from "@/app/_components/product-grid";
import { getCatalog } from "@/composition/catalog";

// La comparten los metadatos y la página. Nada puede transmitirse antes de esta
// llamada, o el estado ya es 200: sin loading.tsx ni <Suspense> por encima.
const loadCategory = cache(async (slug: string) => {
  const catalog = await getCatalog();
  const categories = await catalog.listCategories();
  const category = categories.find((entry) => entry.slug === slug);
  if (!category) {
    notFound();
  }
  return { catalog, category };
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
  const { catalog, category } = await loadCategory(
    (await params).slug,
  );
  const products = await catalog.listProducts({ categorySlug: category.slug });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16 sm:px-6">
      <h1 className="titulo mb-5 text-3xl">
        {category.name}
      </h1>
      <NavSubcategorias categoria={category} />
      <ProductGrid products={products} />
    </main>
  );
}
