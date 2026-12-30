import { Encabezado } from "@/app/_components/encabezado";
import { MovimientoScroll } from "@/app/_components/movimiento-scroll";
import { Pie } from "@/app/_components/pie";
import { getCatalog } from "@/composition/catalog";

// El aviso sale de los datos. Un layout no se vuelve a dibujar al navegar, así
// que después de cargar o eliminar la demo hay que recargar la página.
export default async function CatalogLayout({ children }: LayoutProps<"/">) {
  const catalog = await getCatalog();
  const [categories, esDemo] = await Promise.all([
    catalog.listCategories(),
    catalog.esDemo(),
  ]);
  const aviso = esDemo
    ? "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados."
    : "Catálogo de muestra: los productos y precios son ejemplos.";

  return (
    <>
      <Encabezado categories={categories} />
      <p className="bg-surface-muted text-ink-muted">
        <span className="mx-auto block max-w-6xl px-4 py-2 text-xs text-balance sm:px-6">
          {aviso}
        </span>
      </p>
      {children}
      <Pie />
      <MovimientoScroll />
    </>
  );
}
