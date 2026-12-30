import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Carrusel } from "@/app/_components/carrusel";
import { Cintas } from "@/app/_components/cintas";
import { ImagenDeProducto } from "@/app/_components/galeria-producto";
import {
  productoDeCategoria,
  productosDePortada,
} from "@/app/_components/portada";
import { Inclinable } from "@/app/_components/inclinable";
import { ProductCard } from "@/app/_components/product-card";
import { getCatalog } from "@/composition/catalog";
import type { Product } from "@/domain/catalog/product";

const retraso = (segundos: number) =>
  ({ "--retraso": `${segundos}s` }) as CSSProperties;

// El subtítulo de una categoría sin subcategorías.
function cantidadDeProductos(products: readonly Product[], slug: string) {
  const total = products.filter(({ category }) => category.slug === slug).length;

  return total === 1 ? "1 producto" : `${total} productos`;
}

export default async function Home() {
  const catalog = await getCatalog();
  const [categories, products] = await Promise.all([
    catalog.listCategories(),
    catalog.listProducts(),
  ]);
  const fotos = productosDePortada(products);

  return (
    <main className="overflow-x-clip pb-16">
      <section className="bg-surface-muted">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-4 py-8 sm:px-6 sm:grid-cols-[1.1fr_1fr] md:gap-8 md:py-12">
          <div>
            <h1 className="titulo entrada text-4xl leading-tight text-balance md:text-5xl lg:text-6xl">
              Todo para entrenar, en un solo lugar
            </h1>
            <p
              className="entrada mt-4 max-w-[40ch] text-lg text-ink-muted"
              style={retraso(0.12)}
            >
              Suplementos, ropa deportiva y accesorios. Elegí lo tuyo.
            </p>
            <div className="entrada mt-7" style={retraso(0.22)}>
              <Link href="/productos" className="boton w-full sm:w-auto">
                Ver productos
              </Link>
            </div>
          </div>
          <div
            role="group"
            aria-label="Productos destacados"
            className="placa-portada flex justify-center gap-2 bg-surface px-7 py-4 md:py-6"
          >
            {fotos.length > 0 ? (
              fotos.map((product, indice) => (
                <div
                  key={product.slug}
                  className="entrada-foto h-36 min-w-0 flex-1 md:h-60"
                  style={retraso(0.25 + indice * 0.11)}
                >
                  <ImagenDeProducto product={product} loading="eager" />
                </div>
              ))
            ) : (
              // Sin fotos en el catálogo queda el isotipo, solo decorativo.
              <Image
                src="/marca/isotipo.svg"
                alt=""
                width={193}
                height={83}
                className="entrada-foto h-36 w-3/4 object-contain md:h-60"
              />
            )}
          </div>
        </div>
      </section>

      <Cintas />

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <h2 className="titulo mb-5 text-3xl">Categorías</h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {categories.map((category) => {
            const foto = productoDeCategoria(products, category.slug);

            return (
              <li key={category.slug} className="[perspective:900px]">
                <Inclinable className="h-full">
                  <article className="relative flex h-full min-h-36 items-center justify-between gap-3 border border-line px-4 py-3 hover:border-ink min-[360px]:px-5 sm:flex-col-reverse sm:justify-center sm:px-2 sm:text-center lg:flex-row lg:justify-between lg:px-5 lg:text-left">
                    <div className="min-w-0">
                      <h3 className="titulo text-lg min-[360px]:text-xl sm:text-lg lg:text-xl">
                        <Link
                          href={`/categorias/${category.slug}`}
                          className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-accent"
                        >
                          {category.name}
                        </Link>
                      </h3>
                      <p className="text-sm text-ink-muted">
                        {category.subcategorias.length > 0
                          ? category.subcategorias
                              .map(({ name }) => name)
                              .join(" y ")
                          : cantidadDeProductos(products, category.slug)}
                      </p>
                    </div>
                    {foto ? (
                      <div className="placa pointer-events-none size-22 min-[360px]:size-28 sm:size-24 lg:size-28 shrink-0 bg-surface-muted p-1.5">
                        <ImagenDeProducto product={foto} />
                      </div>
                    ) : null}
                  </article>
                </Inclinable>
              </li>
            );
          })}
        </ul>

        {products.length > 0 ? (
          <div className="mt-11">
            <Carrusel titulo="Productos">
              {products.slice(0, 8).map((product) => (
                <li key={product.slug} className="min-w-0 [perspective:900px]">
                  <ProductCard product={product} nivel="h3" />
                </li>
              ))}
            </Carrusel>
          </div>
        ) : null}
      </div>
    </main>
  );
}
