import { centavos, type Centavos } from "./money";

export type Availability = "available" | "out-of-stock";

/** Una entrada por opción del producto: cero, una o dos. */
export type OptionValues =
  | readonly []
  | readonly [string]
  | readonly [string, string];

export interface Category {
  readonly slug: string;
  readonly name: string;
}

/** Una categoría principal. Hay un solo nivel de subcategorías. */
export interface CategoriaPrincipal extends Category {
  /** En orden de visualización. */
  readonly subcategorias: readonly Category[];
}

/** Una imagen almacenada de un producto. */
export interface ImagenProducto {
  readonly ruta: string;
  /** Null cuando no se describió la imagen. */
  readonly textoAlternativo: string | null;
}

export interface Variant {
  /** Opaco y estable. */
  readonly id: string;
  readonly optionValues: OptionValues;
  readonly price: Centavos;
  readonly availability: Availability;
}

export interface Product {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly category: Category;
  /** Null cuando el producto está directamente en su categoría. */
  readonly subcategoria: Category | null;
  /** Null cuando el producto no tiene marca. */
  readonly marca: string | null;
  readonly optionNames: OptionValues;
  /** En orden de visualización; vacía cuando no hay ninguna. */
  readonly imagenes: readonly ImagenProducto[];
  readonly variants: readonly [Variant, ...Variant[]];
}

/** Variante sin validar: el precio es un número de centavos sin procesar. */
export interface VariantInput {
  readonly id: string;
  readonly optionValues: OptionValues;
  readonly price: number;
  readonly availability: Availability;
}

export interface ProductInput {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly category: Category;
  readonly subcategoria: Category | null;
  readonly marca: string | null;
  readonly optionNames: OptionValues;
  readonly imagenes: readonly ImagenProducto[];
  readonly variants: readonly VariantInput[];
}

// Los campos se copian por nombre: datos internos como el stock no se filtran.
export function createProduct(input: ProductInput): Product {
  assertOneValuePerOption(input);
  // Sin opciones toda combinación es [], así que también admite una sola variante.
  assertUnique(input, "una combinación de opciones", (variant) =>
    JSON.stringify(variant.optionValues),
  );
  assertUnique(input, "un id de variante", (variant) => variant.id);

  return {
    slug: input.slug,
    name: input.name,
    description: input.description,
    category: copyCategory(input.category),
    subcategoria: input.subcategoria && copyCategory(input.subcategoria),
    marca: input.marca,
    optionNames: input.optionNames,
    imagenes: input.imagenes.map(copyImagen),
    variants: toVariants(input),
  };
}

function copyCategory({ slug, name }: Category): Category {
  return { slug, name };
}

function copyImagen({ ruta, textoAlternativo }: ImagenProducto): ImagenProducto {
  return { ruta, textoAlternativo };
}

function toVariants(input: ProductInput): Product["variants"] {
  const [first, ...rest] = input.variants.map(toVariant);
  if (!first) {
    throw new Error(`El producto "${input.slug}" no tiene variantes.`);
  }
  return [first, ...rest];
}

function toVariant(input: VariantInput): Variant {
  return {
    id: input.id,
    optionValues: input.optionValues,
    price: centavos(input.price),
    availability: input.availability,
  };
}

function assertOneValuePerOption(input: ProductInput): void {
  const expected = input.optionNames.length;
  if (input.variants.some((v) => v.optionValues.length !== expected)) {
    throw new Error(
      `El producto "${input.slug}" necesita ${expected} valores de opción por variante.`,
    );
  }
}

function assertUnique(
  input: ProductInput,
  what: string,
  keyOf: (variant: VariantInput) => string,
): void {
  if (new Set(input.variants.map(keyOf)).size !== input.variants.length) {
    throw new Error(`El producto "${input.slug}" repite ${what}.`);
  }
}
