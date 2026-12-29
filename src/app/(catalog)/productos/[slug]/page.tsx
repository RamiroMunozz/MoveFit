import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductDetail } from "@/app/_components/product-detail";
import { getCatalog } from "@/composition/catalog";
import { selectVariant } from "@/domain/catalog/selection";

// Unknown and hidden products take the same path. Nothing may stream before this
// call, or the response status is already 200: no loading.tsx or <Suspense>.
const loadProduct = cache(async (slug: string) => {
  const catalog = await getCatalog();
  const product = await catalog.getProductBySlug(slug);
  if (!product) {
    notFound();
  }
  return product;
});

export async function generateMetadata({
  params,
}: PageProps<"/productos/[slug]">): Promise<Metadata> {
  const product = await loadProduct((await params).slug);

  return { title: product.name };
}

export default async function ProductPage({
  params,
  searchParams,
}: PageProps<"/productos/[slug]">) {
  const product = await loadProduct((await params).slug);
  const { variante } = await searchParams;
  // A repeated parameter arrives as an array and counts as no selection.
  const selected = selectVariant(
    product,
    typeof variante === "string" ? variante : undefined,
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-16 sm:px-6">
      <ProductDetail product={product} selected={selected} />
    </main>
  );
}
