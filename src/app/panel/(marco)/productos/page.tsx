import Link from "next/link";
import { abrirPanel } from "@/composition/panel";
import { Listado } from "./listado";

const NUEVO = "/panel/productos/nuevo";
const PRIMARIO =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-3.5 font-semibold text-accent-ink hover:bg-accent-strong";

export default async function Productos() {
  const { catalogo } = await abrirPanel();
  const productos = await catalogo.listar();

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight">Productos</h1>
          <p className="text-ink-muted">
            {productos.length === 1
              ? "1 producto"
              : `${productos.length} productos`}
          </p>
        </div>
        {productos.length > 0 ? (
          <Link href={NUEVO} className={PRIMARIO}>
            Nuevo producto
          </Link>
        ) : null}
      </div>

      {productos.length === 0 ? (
        <div className="rounded-[10px] border border-line bg-surface px-4.5 py-8 text-center">
          <p className="mb-4">Todavía no hay productos.</p>
          <Link href={NUEVO} className={PRIMARIO}>
            Crear el primer producto
          </Link>
        </div>
      ) : (
        <Listado productos={productos} />
      )}
    </>
  );
}
