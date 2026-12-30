import Link from "next/link";
import type { CSSProperties } from "react";
import { formatArs } from "@/domain/catalog/money";
import type { Product, Variant } from "@/domain/catalog/product";
import { optionGroups } from "@/domain/catalog/selection";
import { ControlesDeImagen, ImagenDeProducto } from "./galeria-producto";
import { Inclinable } from "./inclinable";
import { Marca } from "./marca";
import { OptionSelector } from "./option-selector";

const NAV_LINK =
  "inline-flex min-h-11 items-center text-sm text-ink-muted underline decoration-line underline-offset-4 hover:text-accent-strong";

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
      <nav aria-label="Volver al catálogo" className="mb-2">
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

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:items-start lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <div>
          <div className="[perspective:900px]">
            <Inclinable>
              <div className="placa aspect-square bg-surface-muted p-6 lg:p-12">
                <ImagenDeProducto
                  product={product}
                  posicion={imagen}
                  loading="eager"
                />
              </div>
            </Inclinable>
          </div>
          <ControlesDeImagen
            product={product}
            elegida={imagen ?? 1}
            variante={selected.id}
          />
        </div>

        <div>
          <h1 className="titulo text-3xl leading-tight text-balance lg:text-4xl">
            {product.name}
          </h1>
          <Marca marca={product.marca} className="mt-2 text-lg" />
          <Offer variant={selected} />
          <OptionSelector
            slug={product.slug}
            groups={optionGroups(product, selected)}
            imagen={imagen}
          />
          <p className="mt-7 max-w-prose border-t border-line pt-5 text-ink-muted">
            {product.description}
          </p>
        </div>
      </div>
    </article>
  );
}

// Permanece montado entre selecciones para que se anuncie el cambio.
function Offer({ variant }: { variant: Variant }) {
  const precio = formatArs(variant.price);

  return (
    <div role="status" className="mt-4">
      <p data-precio className="tabular-nums [container-type:inline-size]">
        <span
          className="titulo monto text-accent-strong [--tope:1.875rem] lg:[--tope:2.25rem]"
          style={{ "--letras": precio.length } as CSSProperties}
        >
          {precio}
        </span>
      </p>
      {variant.availability === "available" ? (
        <p className="mt-1 text-sm font-semibold text-ink-muted">Disponible</p>
      ) : (
        <p className="mt-2 inline-block bg-ink px-3 py-1 font-bold text-surface">
          Sin stock
        </p>
      )}
    </div>
  );
}
