# Identidad visual

## Objetivo

Aplicar al sitio la maqueta aprobada por el dueño: identidad de MoveFit, solo fondo
claro, con movimiento vistoso y profesional.

## Alcance

- Colores (rojo `#E31E25`, gris `#4F4F4D`), tipografía Saira, logo, encabezado y pie.
- Inicio con portada, categorías, cintas inclinadas que avanzan al scrollear y
  carrusel de productos leídos del catálogo.
- Listado y detalle con el nuevo diseño.
- Animación C (inclinación y reflejo, solo con ratón) en **todas** las tarjetas:
  categorías del inicio, carrusel, listado y la foto principal del detalle, con un
  mismo componente. Ampliación pedida por el usuario; las de combos, cuando existan.
- Logo vectorial en color (`demo/diseno/*.svg` copiados a `public/marca/`) en
  lugar de los PNG recortados. Cambio pedido por el usuario.
- Entrada de la portada, corte rojo en el menú, botones, encabezado que se achica
  y barra de avance.
- Todo movimiento se apaga con "reducir movimiento".

## Fuera de alcance, con su etapa

- El producto que vuela al pedido (D): etapa del carrito.
- El combo que se arma al scrollear (E) y la portada de combos: etapa de combos.
- Buscador, ofertas y pedido por WhatsApp.

## Referencia local, no versionada

`demo/diseno/maqueta-animaciones.html` y `demo/diseno/vitrina.html`.

## Restricciones

- Sin datos reales, fotos de combos, teléfonos ni precios del cliente en el
  repositorio.
- TDD estricto (`npm test`, `npm run test:db`, `npm run test:e2e`).
- El usuario hace los commits.
- Ruta: delegada a un solo escritor (más de dos archivos).

## Tareas

- [x] T1. Base: colores, tipografía, logo, encabezado y pie.
- [x] T2. Inicio: portada, categorías, cintas y carrusel de productos.
- [x] T3. Listado y detalle, con tarjetas en 3D.
- [x] T4. Movimiento del menú y el encabezado, y "reducir movimiento".
- [x] T5. Adaptación a todas las pantallas y menú de teléfono (pedido del usuario):
  menú desplegable en teléfono y tableta (menos de 1024 px) con subcategorías,
  encabezado fijo, repaso de 320 a 1920 px y apaisado, pie más chico y tarjetas de
  categoría con subtítulo. Lo mismo en la maqueta local, con buscador y Pedido.

## Criterios de aceptación

- El sitio se ve como la maqueta a 360 px y 1280 px, sin desplazamiento horizontal.
- El carrusel se maneja con teclado y con el dedo.
- Con "reducir movimiento" nada se mueve y todo el contenido se ve.
- `lint`, `typecheck`, los tres juegos de pruebas y `build` terminan sin errores.

## Evidencia

Ruta: delegada a un solo escritor. TDD estricto. Sin commit: los hace el usuario.

RED observado:

- `npx vitest run tests/app/portada.test.ts`: falla, el módulo no existía.
- `npm run test:e2e -- home.spec identidad.spec categories.spec`: 17 fallan, 29 pasan.
- Ampliación 3D: `npm run test:e2e -- identidad.spec`: 2 fallan (categorías del
  inicio y foto del detalle), 17 pasan.

T5:

- RED: `npm run test:e2e -- responsive.spec`: 11 fallan, 11 pasan. Ajustes tras las
  capturas (nombres partidos a 320 px y pie a media página): 2 fallan, 3 pasan.
- El menú usa el atributo `popover` del navegador: abre, cierra con Escape o al
  tocar afuera y funciona sin JavaScript. JavaScript agrega el foco al abrir, el
  cierre al navegar o salir con el teclado y `aria-expanded`.
- El pie usa isotipo y nombre; el logo completo se quitó de `public/`.
- Maqueta local repasada con un guion a los mismos tamaños: sin desborde, y el menú
  toma el foco y se cierra con Escape.

Verificación final:

- `npm run lint`: sin errores ni advertencias.
- `npm run typecheck`: sin errores.
- `npm test`: 299 pasan (18 archivos).
- `npm run test:db`: 266 pasan (8 archivos).
- `npm run test:e2e`: 156 pasan.
- `npm run build`: termina bien.
- Capturas con la demo a 320, 360, 390, 768, 1024, 1280, 1920 y apaisado, con el
  menú abierto: sin desplazamiento horizontal. La demo quedó cargada.

Pendiente: revisión del dueño, prueba en un teléfono real, Firefox y Safari, y
lector de pantalla.

Decisiones: el menú principal pasó al encabezado y en la página quedan solo las
subcategorías; se actualizó la especificación `project-tooling` de la página de
inicio, que prohibía productos, precios e identidad de marca.

Tamaño: más de 1.900 líneas modificadas o nuevas, sobre el presupuesto de 400; la
estrategia de entrega queda por decidir.

## Cierre (2026-12-30)

- Commit del usuario: c6de6e7. Verificado antes del commit: lint, typecheck, build, npm test 299, test:db 266, test:e2e 156.
- Revisión nativa: omitida por decisión del usuario.
- Pendiente: prueba en un teléfono real, Safari, Firefox y lector de pantalla.
