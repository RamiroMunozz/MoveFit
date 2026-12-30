import Link from "next/link";
import { BarraInferior, BarraLateral } from "@/app/panel/_components/navegacion";
import { salir } from "@/app/panel/ingresar/acciones";
import { abrirPanel } from "@/composition/panel";

const BOTON =
  "inline-flex min-h-11 items-center rounded-lg border border-field bg-surface px-3 font-medium whitespace-nowrap hover:bg-surface-muted";

// El marco de las pantallas con sesión. Pide el panel para mostrar de quién es la
// sesión, pero no protege: cada página y acción vuelve a pedirlo.
export default async function Marco({ children }: LayoutProps<"/panel">) {
  const { correo } = await abrirPanel();

  return (
    <div className="flex-1 lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <BarraLateral
        pie={
          <div className="mt-auto flex items-center gap-2.5 border-t border-line px-2 pt-3">
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-semibold text-surface uppercase"
            >
              {correo.charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              {/* El nombre del correo entra en la barra; entero, al señalarlo. */}
              <p className="truncate font-medium" title={correo}>
                {correo.split("@")[0]}
              </p>
              <p className="text-xs text-ink-muted">Dueño</p>
            </div>
            <form action={salir}>
              <button type="submit" className={BOTON}>
                Salir
              </button>
            </form>
          </div>
        }
      />
      <div className="min-w-0">
        <header className="sticky top-0 z-5 flex items-center justify-between gap-3 border-b border-line bg-surface px-3.5 py-2.5 lg:static lg:px-7">
          <p className="font-semibold">Panel de la tienda</p>
          <Link href="/" className={BOTON}>
            Ver tienda
          </Link>
        </header>
        <main className="max-w-290 px-3.5 pt-4.5 pb-24 lg:px-7 lg:pt-6">
          {children}
        </main>
      </div>
      <BarraInferior />
    </div>
  );
}
