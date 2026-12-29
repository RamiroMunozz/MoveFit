import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CategoryNav } from "@/app/_components/category-nav";
import { ProductGrid } from "@/app/_components/product-grid";
import { getCatalog } from "@/composition/catalog";

// Igual que en la página de categoría: nada puede transmitirse antes de esta
// llamada, o el estado ya es 200.
const loadSubcategory = cache(async (slug: string, slugSubcategoria: string) => {
  const catalog = await getCatalog();
  const categories = await catalog.listCategories();
  const category = categories.find((entry) => entry.slug === slug);
  // Una subcategoría solo existe bajo su propia categoría.
  const subcategoria = category?.subcategorias.find(
    (entry) => entry.slug === slugSubcategoria,
  );
  if (!category || !subcategoria) {
    notFound();
  }
  return { catalog, categories, category, subcategoria };
});

type Props = PageProps<"/categorias/[slug]/[subcategoria]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, subcategoria: slugSubcategoria } = await params;
  const { category, subcategoria } = await loadSubcategory(
    slug,
    slugSubcategoria,
  );

  return { title: `${subcategoria.name} - ${category.name}` };
}

export default async function SubcategoryPage({ params }: Props) {
  const { slug, subcategoria: slugSubcategoria } = await params;
  const { catalog, categories, category, subcategoria } =
    await loadSubcategory(slug, slugSubcategoria);
  const products = await catalog.listProducts({
    categorySlug: category.slug,
    slugSubcategoria: subcategoria.slug,
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-16 sm:px-6">
      <CategoryNav
        categories={categories}
        currentSlug={category.slug}
        slugSubcategoria={subcategoria.slug}
      />
      <h1 className="mb-6 text-3xl font-extrabold tracking-tight">
        {subcategoria.name}
      </h1>
      <ProductGrid products={products} />
    </main>
  );
}
