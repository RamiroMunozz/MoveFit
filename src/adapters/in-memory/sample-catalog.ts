// Fictional data: no real brands, no health or performance claims.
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
  categories: [
    { slug: "suplementos", name: "Suplementos" },
    { slug: "indumentaria", name: "Indumentaria" },
    { slug: "accesorios", name: "Accesorios" },
  ],
  products: [
    {
      slug: "proteina-en-polvo",
      name: "Proteína en polvo de muestra",
      description:
        "Producto de muestra: polvo en envase, con opciones de sabor y peso. No es un artículo real.",
      categorySlug: "suplementos",
      status: "published",
      optionNames: ["Sabor", "Peso"],
      variants: [
        variant("proteina-vainilla-500g", ["Vainilla", "500 g"], 1250050, 48271),
        variant("proteina-vainilla-1kg", ["Vainilla", "1 kg"], 2200000, 6),
        variant("proteina-chocolate-500g", ["Chocolate", "500 g"], 1300000, 0),
        variant("proteina-chocolate-1kg", ["Chocolate", "1 kg"], 2300000, 4),
      ],
    },
    {
      slug: "barra-de-cereal",
      name: "Barra de cereal de muestra",
      description:
        "Producto de muestra: barra envasada, en dos sabores. No es un artículo real.",
      categorySlug: "suplementos",
      status: "published",
      optionNames: ["Sabor"],
      variants: [
        variant("barra-frutilla", ["Frutilla"], 150000, 30),
        variant("barra-chocolate", ["Chocolate"], 150000, 25),
      ],
    },
    {
      slug: "remera",
      name: "Remera de muestra",
      description:
        "Producto de muestra: remera lisa, con opciones de talle y color. No es un artículo real.",
      categorySlug: "indumentaria",
      status: "published",
      optionNames: ["Talle", "Color"],
      variants: [
        variant("remera-s-negro", ["S", "Negro"], 900000, 8),
        variant("remera-s-azul", ["S", "Azul"], 950000, 0),
        variant("remera-m-negro", ["M", "Negro"], 1100000, 5),
        // Inactive and cheapest: visitors must never see it.
        variant("remera-s-blanco", ["S", "Blanco"], 500000, 3, false),
      ],
    },
    {
      slug: "calza",
      name: "Calza de muestra",
      description:
        "Producto de muestra: calza lisa, con opciones de talle. No es un artículo real.",
      categorySlug: "indumentaria",
      status: "published",
      optionNames: ["Talle"],
      variants: [
        variant("calza-s", ["S"], 1800000, 0),
        variant("calza-m", ["M"], 1800000, 0),
      ],
    },
    {
      slug: "botella",
      name: "Botella de muestra",
      description:
        "Producto de muestra: botella reutilizable. No es un artículo real.",
      categorySlug: "accesorios",
      status: "published",
      optionNames: [],
      variants: [variant("botella-unica", [], 800000, 12)],
    },
    {
      slug: "banda-elastica",
      name: "Banda elástica de muestra",
      description:
        "Producto de muestra: banda elástica, con opciones de largo. No es un artículo real.",
      categorySlug: "accesorios",
      status: "published",
      optionNames: ["Largo"],
      variants: [
        variant("banda-corta", ["Corta"], 600000, 0),
        variant("banda-larga", ["Larga"], 750000, 9),
      ],
    },
    {
      slug: "mochila",
      name: "Mochila de muestra",
      description:
        "Producto de muestra: mochila todavía sin publicar. No es un artículo real.",
      categorySlug: "accesorios",
      status: "draft",
      optionNames: [],
      variants: [variant("mochila-unica", [], 2500000, 4)],
    },
  ],
};
