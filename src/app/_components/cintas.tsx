import type { CSSProperties } from "react";

const RUBROS = "Suplementos  /  Ropa deportiva  /  Accesorios  /  ".repeat(6);
const ENVIOS =
  "Envíos gratis en San Rafael  /  Envíos a todo el país  /  ".repeat(8);

const velocidad = (valor: number) =>
  ({ "--velocidad": valor }) as CSSProperties;

/** Dos bandas inclinadas, solo decorativas, que avanzan con la página. */
export function Cintas() {
  return (
    <div className="py-[calc(1.5rem+2vw)]">
      <div aria-hidden="true" className="cinta -rotate-2 scale-105 bg-accent py-3 text-accent-ink">
        <div
          data-cinta
          style={velocidad(-0.5)}
          className="titulo text-3xl md:text-5xl"
        >
          {RUBROS}
        </div>
      </div>
      <div aria-hidden="true" className="cinta mt-[calc(2.7vw+0.25rem)] rotate-1 scale-105 bg-ink py-2 text-surface">
        <div
          data-cinta
          style={velocidad(0.35)}
          className="titulo cinta-inversa text-xl"
        >
          {ENVIOS}
        </div>
      </div>
    </div>
  );
}
