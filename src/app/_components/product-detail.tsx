import Link from "next/link";
import { formatArs } from "@/domain/catalog/money";
import type { Product, Variant } from "@/domain/catalog/product";
import { optionGroups } from "@/domain/catalog/selection";
import { ControlesDeImagen, ImagenDeProducto } from "./galeria-producto";
import { Marca } from "./marca";
import { OptionSelector } from "./option-selector";

const NAV_LINK =
  "inline-flex min-h-11 items-center text-lg text-ink-muted underline decoration-line underline-offset-4 hover:text-accent";

export function ProductDetail({
  product,
  selected,
  imagen,
}: {
  product: Product;
  selected: Variant;
  /** La posición pedida, desde 1; undefined muestra la primera. */
  imagen?: number;
}) {
  const { category, subcategoria } = product;

  return (
    <article>
      <nav aria-label="Volver al catálogo" className="mb-4">
        <ul className="flex flex-wrap gap-x-6">
          <li>
            <Link href="/productos" className={NAV_LINK}>
              Todos los productos
            </Link>
          </li>
          <li>
            <Link href={`/categorias/${category.slug}`} className={NAV_LINK}>
              {category.name}
            </Link>
          </li>
          {subcategoria ? (
            <li>
              <Link
                href={`/categorias/${category.slug}/${subcategoria.slug}`}
                className={NAV_LINK}
              >
                {subcategoria.name}
              </Link>
            </li>
          ) : null}
        </ul>
      </nav>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-12">
        <div>
          <div className="aspect-4/3 rounded-card bg-surface-muted p-8 lg:aspect-square lg:p-12">
            <ImagenDeProducto
              product={product}
              posicion={imagen}
              loading="eager"
            />
          </div>
          <ControlesDeImagen
            slug={product.slug}
            total={product.imagenes.length}
            elegida={imagen ?? 1}
            variante={selected.id}
          />
        </div>

        <div>
          <h1 className="text-4xl leading-tight font-black tracking-tight text-balance lg:text-5xl">
            {product.name}
          </h1>
          <Marca marca={product.marca} className="mt-2 text-lg" />
          <Offer variant={selected} />
          <OptionSelector
            slug={product.slug}
            groups={optionGroups(product, selected)}
            imagen={imagen}
          />
          <p className="mt-6 max-w-prose text-lg text-ink-muted">
            {product.description}
          </p>
        </div>
      </div>
    </article>
  );
}

// Permanece montado entre selecciones para que se anuncie el cambio.
function Offer({ variant }: { variant: Variant }) {
  return (
    <div role="status" className="mt-4">
      <p className="text-3xl font-black tracking-tight tabular-nums lg:text-4xl">
        {formatArs(variant.price)}
      </p>
      {variant.availability === "available" ? (
        <p className="mt-3 text-lg font-bold text-accent">Disponible</p>
      ) : (
        <p className="mt-3 inline-block rounded-md bg-ink px-3 py-1 text-lg font-bold text-surface">
          Sin stock
        </p>
      )}
    </div>
  );
}
