// El aspecto de los enlaces que eligen una opción o una imagen. Los estados
// difieren en borde, grosor de letra y texto, no solo en color. El padding
// horizontal compensa el borde, así seleccionar no mueve nada.
export const CHIP =
  "inline-flex min-h-12 min-w-14 items-center justify-center gap-2 rounded-card text-lg";
export const IDLE = "border border-ink-muted px-4.5 hover:bg-surface-muted";
export const SELECTED =
  "border-3 border-ink bg-surface-muted px-4 font-extrabold";
