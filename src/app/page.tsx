import Link from "next/link";
import { getCatalog } from "@/composition/catalog";

export default async function Home() {
  const catalog = await getCatalog();
  const categories = await catalog.listCategories();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-6xl font-black tracking-tight sm:text-8xl">MoveFit</h1>
      <p className="mt-4 max-w-xl text-xl text-balance text-ink-muted">
        Tienda de suplementos, indumentaria deportiva y accesorios.
      </p>
      <Link
        href="/productos"
        className="mt-8 inline-flex min-h-12 items-center rounded-card bg-accent px-6 text-lg font-bold text-accent-ink"
      >
        Ver todos los productos
      </Link>
      <ul className="mt-10 grid gap-4 lg:grid-cols-3 lg:gap-6">
        {categories.map(({ slug, name }) => (
          <li key={slug}>
            <Link
              href={`/categorias/${slug}`}
              className="flex min-h-32 items-end rounded-card bg-surface-muted p-5 text-3xl font-extrabold tracking-tight hover:bg-line lg:min-h-56 lg:text-4xl"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
