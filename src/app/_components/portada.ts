import type { Product } from "@/domain/catalog/product";

const conFoto = (product: Product) => product.imagenes.length > 0;

/**
 * Hasta tres productos con foto para la portada: primero uno por categoría y
 * después los que falten, siempre en el orden del catálogo.
 */
export function productosDePortada(
  products: readonly Product[],
): readonly Product[] {
  const candidatos = products.filter(conFoto);
  const porCategoria = candidatos.filter(
    ({ category }, indice) =>
      candidatos.findIndex((otro) => otro.category.slug === category.slug) ===
      indice,
  );
  const resto = candidatos.filter((product) => !porCategoria.includes(product));

  return [...porCategoria, ...resto].slice(0, 3);
}

export function productoDeCategoria(
  products: readonly Product[],
  slug: string,
): Product | undefined {
  return products.find(
    (product) => product.category.slug === slug && conFoto(product),
  );
}
