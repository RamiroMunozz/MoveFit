import Image from "next/image";

export function Pie() {
  return (
    <footer className="mt-auto border-t border-line text-sm text-ink-muted">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-3 flex items-center gap-2">
          <Image
            src="/marca/isotipo.svg"
            alt=""
            width={193}
            height={83}
            className="h-5 w-auto"
          />
          <Image
            src="/marca/nombre.svg"
            alt="MoveFit"
            width={376}
            height={48}
            className="h-3 w-auto"
          />
        </div>
        <p>Suplementos, ropa deportiva y accesorios.</p>
        <ul className="mt-2 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-6">
          <li>Envíos gratis en San Rafael</li>
          <li>Envíos a todo el país</li>
          <li>Atención con cita previa</li>
          <li>@movefit_sr</li>
        </ul>
      </div>
    </footer>
  );
}
