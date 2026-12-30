// El aspecto de los enlaces que eligen una opción o una sección. Los estados
// difieren en relleno, grosor de borde y de letra, no solo en color. El padding
// horizontal compensa el borde, así seleccionar no mueve nada.
export const CHIP =
  "inline-flex min-h-12 max-w-full min-w-14 items-center justify-center gap-2 py-1 text-center text-base";
export const IDLE = "border border-ink-muted px-4.5 hover:bg-surface-muted";
export const SELECTED =
  "border-3 border-ink bg-ink px-4 font-extrabold text-surface";
