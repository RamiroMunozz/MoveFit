// Datos ficticios: marcas inventadas, sin marcas reales ni afirmaciones de salud o rendimiento.
import type { CatalogSeed, VariantRecord } from "@/domain/catalog/record";
import type { OptionValues } from "@/domain/catalog/product";

function variant(
  id: string,
  optionValues: OptionValues,
  priceCentavos: number,
  stock: number,
  isActive = true,
): VariantRecord {
  return { id, optionValues, priceCentavos, stock, isActive };
}

export const sampleCatalog: CatalogSeed = {
  origin: "sample",
  categories: [
    { slug: "suplementos", name: "Suplementos", subcategorias: [] },
    {
      slug: "indumentaria",
      name: "Indumentaria",
      subcategorias: [
        { slug: "mujer", name: "Mujer" },
        // Sin productos: muestra una página de subcategoría vacía.
        { slug: "hombre", name: "Hombre" },
      ],
    },
    { slug: "accesorios", name: "Accesorios", subcategorias: [] },
  ],
  products: [
    {
      slug: "proteina-en-polvo",
      name: "Proteína en polvo de muestra",
      description:
        "Producto de muestra: polvo en envase, con opciones de sabor y peso. No es un artículo real.",
      categorySlug: "suplementos",
      slugSubcategoria: null,
      marca: "Velquira",
      imagenes: [],
      status: "published",
      optionNames: ["Sabor", "Peso"],
      variants: [
        variant("5a000000-0000-4000-8000-000000000001", ["Vainilla", "500 g"], 1250050, 48271),
        variant("5a000000-0000-4000-8000-000000000002", ["Vainilla", "1 kg"], 2200000, 6),
        variant("5a000000-0000-4000-8000-000000000003", ["Chocolate", "500 g"], 1300000, 0),
        variant("5a000000-0000-4000-8000-000000000004", ["Chocolate", "1 kg"], 2300000, 4),
      ],
    },
    {
      slug: "barra-de-cereal",
      name: "Barra de cereal de muestra",
      description:
        "Producto de muestra: barra envasada, en dos sabores. No es un artículo real.",
      categorySlug: "suplementos",
      slugSubcategoria: null,
      marca: "Velquira",
      imagenes: [],
      status: "published",
      optionNames: ["Sabor"],
      variants: [
        variant("5a000000-0000-4000-8000-000000000005", ["Frutilla"], 150000, 30),
        variant("5a000000-0000-4000-8000-000000000006", ["Chocolate"], 150000, 25),
      ],
    },
    {
      slug: "remera",
      name: "Remera de muestra",
      description:
        "Producto de muestra: remera lisa, con opciones de talle y color. No es un artículo real.",
      categorySlug: "indumentaria",
      slugSubcategoria: null,
      marca: "Zolvenda",
      imagenes: [],
      status: "published",
      optionNames: ["Talle", "Color"],
      variants: [
        variant("5a000000-0000-4000-8000-000000000007", ["S", "Negro"], 900000, 8),
        variant("5a000000-0000-4000-8000-000000000008", ["S", "Azul"], 950000, 0),
        variant("5a000000-0000-4000-8000-000000000009", ["M", "Negro"], 1100000, 5),
        // Inactiva y la más barata: los visitantes nunca deben verla.
        variant("5a000000-0000-4000-8000-000000000010", ["S", "Blanco"], 500000, 3, false),
      ],
    },
    {
      slug: "calza",
      name: "Calza de muestra",
      description:
        "Producto de muestra: calza lisa, con opciones de talle. No es un artículo real.",
      categorySlug: "indumentaria",
      slugSubcategoria: "mujer",
      marca: "Zolvenda",
      imagenes: [],
      status: "published",
      optionNames: ["Talle"],
      variants: [
        variant("5a000000-0000-4000-8000-000000000011", ["S"], 1800000, 0),
        variant("5a000000-0000-4000-8000-000000000012", ["M"], 1800000, 0),
      ],
    },
    {
      slug: "botella",
      name: "Botella de muestra",
      description:
        "Producto de muestra: botella reutilizable. No es un artículo real.",
      categorySlug: "accesorios",
      slugSubcategoria: null,
      marca: null,
      imagenes: [],
      status: "published",
      optionNames: [],
      variants: [variant("5a000000-0000-4000-8000-000000000013", [], 800000, 12)],
    },
    {
      slug: "banda-elastica",
      name: "Banda elástica de muestra",
      description:
        "Producto de muestra: banda elástica, con opciones de largo. No es un artículo real.",
      categorySlug: "accesorios",
      slugSubcategoria: null,
      marca: null,
      imagenes: [],
      status: "published",
      optionNames: ["Largo"],
      variants: [
        variant("5a000000-0000-4000-8000-000000000014", ["Corta"], 600000, 0),
        variant("5a000000-0000-4000-8000-000000000015", ["Larga"], 750000, 9),
      ],
    },
    {
      slug: "mochila",
      name: "Mochila de muestra",
      description:
        "Producto de muestra: mochila todavía sin publicar. No es un artículo real.",
      categorySlug: "accesorios",
      slugSubcategoria: null,
      marca: null,
      imagenes: [],
      status: "draft",
      optionNames: [],
      variants: [variant("5a000000-0000-4000-8000-000000000016", [], 2500000, 4)],
    },
  ],
};
