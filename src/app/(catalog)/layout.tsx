import { Encabezado } from "@/app/_components/encabezado";
import { MovimientoScroll } from "@/app/_components/movimiento-scroll";
import { Pie } from "@/app/_components/pie";
import { getCatalog } from "@/composition/catalog";

const AVISOS = {
  demo: "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados.",
  sample: "Catálogo de muestra: los productos y precios son ejemplos.",
};

// El aviso sale de los datos. Un layout no se vuelve a dibujar al navegar, así
// que después de cargar o eliminar la demo hay que recargar la página.
export default async function CatalogLayout({ children }: LayoutProps<"/">) {
  const catalog = await getCatalog();
  const [categories, origen] = await Promise.all([
    catalog.listCategories(),
    catalog.origenDelAviso(),
  ]);

  return (
    <>
      <Encabezado categories={categories} />
      {origen ? (
        <p className="bg-surface-muted text-ink-muted">
          <span className="mx-auto block max-w-6xl px-4 py-2 text-xs text-balance sm:px-6">
            {AVISOS[origen]}
          </span>
        </p>
      ) : null}
      {children}
      <Pie />
      <MovimientoScroll />
    </>
  );
}
