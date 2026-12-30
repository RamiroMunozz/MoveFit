import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { imagenElegida } from "@/app/_components/href-producto";
import { ProductDetail } from "@/app/_components/product-detail";
import { getCatalog } from "@/composition/catalog";
import { selectVariant } from "@/domain/catalog/selection";

// Los productos desconocidos y ocultos siguen el mismo camino. Nada puede
// transmitirse antes, o el estado ya es 200: sin loading.tsx ni <Suspense>.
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
  const { variante, imagen } = await searchParams;
  // Un parámetro repetido llega como arreglo y cuenta como sin selección.
  const selected = selectVariant(
    product,
    typeof variante === "string" ? variante : undefined,
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-16 sm:px-6">
      <ProductDetail
        product={product}
        selected={selected}
        imagen={imagenElegida(imagen, product.imagenes.length)}
      />
    </main>
  );
}
