"use client";

import { useEffect } from "react";

/**
 * Publica cuánto se bajó para que el CSS mueva las cintas y la barra de avance
 * y achique el encabezado. No dibuja nada: sin JavaScript la página queda quieta.
 */
export function MovimientoScroll() {
  useEffect(() => {
    const raiz = document.documentElement;
    let pedido = 0;

    function publicar() {
      pedido = 0;
      const recorrido = raiz.scrollHeight - window.innerHeight;
      raiz.style.setProperty("--desplazamiento", `${window.scrollY}px`);
      raiz.style.setProperty(
        "--avance",
        String(recorrido > 0 ? Math.min(1, window.scrollY / recorrido) : 0),
      );
      // Dos umbrales: al achicarse, la página se acorta y no debe oscilar.
      if (window.scrollY > 80) raiz.dataset.compacto = "";
      else if (window.scrollY < 20) delete raiz.dataset.compacto;
    }

    function alBajar() {
      pedido ||= requestAnimationFrame(publicar);
    }

    publicar();
    window.addEventListener("scroll", alBajar, { passive: true });

    return () => {
      window.removeEventListener("scroll", alBajar);
      cancelAnimationFrame(pedido);
    };
  }, []);

  return null;
}
