import { Icono } from "@/app/panel/_components/icono";
import { GRUPOS } from "@/app/panel/_components/secciones";
import { abrirPanel } from "@/composition/panel";

export default async function Resumen() {
  await abrirPanel();
  const pendientes = GRUPOS.flatMap(({ secciones }) => secciones).filter(
    ({ ruta }) => !ruta,
  );

  return (
    <>
      <div className="mb-5">
        <h1 className="text-[22px] font-bold tracking-tight">Resumen</h1>
        <p className="text-ink-muted">
          Hola. Este es el panel de la tienda; las secciones se habilitan por
          etapas.
        </p>
      </div>
      <section
        aria-labelledby="lo-que-viene"
        className="max-w-160 overflow-hidden rounded-[10px] border border-line bg-surface"
      >
        <h2
          id="lo-que-viene"
          className="border-b border-line px-4.5 py-3.5 text-[15px] font-semibold"
        >
          Lo que viene
        </h2>
        <ul className="divide-y divide-line">
          {pendientes.map(({ nombre, icono, explicacion }) => (
            <li key={nombre} className="flex gap-3 px-4.5 py-3">
              <Icono nombre={icono} className="mt-0.5 text-ink-muted" />
              <div>
                <p className="font-semibold">{nombre}</p>
                <p className="text-ink-muted">{explicacion}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
