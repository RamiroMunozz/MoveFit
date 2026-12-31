# Tareas: panel de administración (`panel-admin`)

## Review Workload Forecast

| Campo | Valor |
|-------|-------|
| Líneas cambiadas estimadas | 7.000–9.000, con pruebas, migraciones y documentación (la propuesta preveía 4.800–6.400) |
| Riesgo frente al presupuesto de 400 líneas | Alto |
| PR encadenados recomendados | Sí |
| División sugerida | 25 cortes, cada uno con su commit |
| Estrategia de entrega | ask-on-risk |
| Estrategia de encadenado | Sin pull requests: commits directos en desarrollo, con excepción de tamaño aceptada |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: size-exception
400-line budget risk: High

**Antes de implementar, el usuario debe elegir una opción:**

| Opción | Cómo funciona | Cuándo conviene |
|---|---|---|
| `stacked-to-main` | Cada corte se integra en orden a la rama principal | Cortes que se pueden usar por separado; es el caso de este cambio |
| `feature-branch-chain` | Los cortes se acumulan en una rama de la función y solo ella se integra al final | Si nada del panel debe llegar a la rama principal hasta terminar |
| `size-exception` | Un commit por corte grande (los de la propuesta), sin dividir más | La bitácora ya admite commits de más de 400 líneas si son una función completa |

Seis cortes (U2b, U3b, U3c, U6b, U7b y U8a) se estiman entre 420 y 450 líneas: dividirlos más separaría el comportamiento de sus pruebas, así que se recomienda aceptar en ellos la excepción de tamaño con cualquiera de las estrategias.

Las estimaciones son gruesas y las anteriores quedaron cortas. Si un corte supera las 400 líneas, se informa el total; no se quitan pruebas, comentarios ni documentación para ajustarlo.

## Cómo leer este documento

- Cada casilla es una tarea. **[USER]** la hace el usuario. **[P]** puede hacerse en paralelo con las otras **[P]** contiguas del mismo corte; el resto es secuencial.
- TDD estricto: **RED** (la prueba falla y se observa), **GREEN** (pasa), **REFACTOR**.
- Los agentes no leen ni editan archivos de entorno y no hacen commits.
- Las rutas de migración con `*` llevan la marca de tiempo del día en que se crean, siempre posterior a la última.
- Cierre de cada corte: prueba focalizada, `npm test`, `npm run lint`, `npm run typecheck`; desde U0b, además `npm run test:db` y `npm run test:e2e` cuando el corte toca base o pantallas. Se anota el resultado real y el conteo de líneas.

### Claves de requisitos

| Clave | Requisito |
|---|---|
| AP1–AP4 | acceso-panel: ingreso y salida; acceso exclusivo; cuenta única; alta y recuperación |
| GC1–GC11 | gestion-catalogo: listado; alta y edición; publicar y archivar; variantes; precio y costo; atributos; fotos; vista previa; categorías y marcas; ediciones desactualizadas; teléfono |
| RV1–RV7 | registro-ventas: registrar; copia de datos; stock suficiente; envío repetido; historial; anulación; pedidos futuros |
| CB | catalog-browsing: organización, detalle, navegación, aviso, muestra |
| CP1–CP7 | catalog-persistence: escritura del dueño; costo; ventas privadas; guardado completo; valores como datos; lectura pública; privilegios mínimos |
| PT1–PT5 | project-tooling: entorno de pruebas; reinicio protegido; comandos; inicio; README |
| DC | demo-catalog: conservar el historial de ventas |
| DI | domain-isolation: directorio de reglas |

## Cortes y unidades de trabajo

| Unidad | Resultado | Líneas | Prueba focalizada | Comprobación en ejecución | Reversión |
|---|---|---:|---|---|---|
| U0a | Entorno de pruebas generado | 300 | `npm test -- tests/scripts` | Iniciar ambos entornos a la vez | `scripts/pruebas/` |
| U0b | Las pruebas solo usan ese entorno | 380 | `npm run test:db` | Desarrollo sin cambios tras las pruebas | Commit completo; vuelve la guarda original |
| U1a | Permisos del dueño en la base | 380 | `npm run test:db` | Dueño, otra cuenta y público por la API | Migración inversa nueva |
| U1b | Comando de cuenta y registro cerrado | 300 | `npm test -- tests/scripts` | [USER] crea su cuenta | `scripts/catalog/cuenta.ts` y configuración |
| U2a | Sesión, proxy y acceso verificado | 350 | `npm test -- tests/app` | N/A: aún sin pantallas | `src/proxy.ts`, `src/composition/panel.ts` |
| U2b | Ingreso, salida y marco del panel | 420 | `npm run test:e2e` | Entrar y salir a 360 px | `src/app/panel/` |
| U3a | Reglas de edición de productos | 320 | `npm test -- tests/domain` | N/A: funciones puras | Archivos nuevos de `src/domain/` |
| U3b | Guardado atómico de productos | 450 | `npm run test:db` | Guardar por la API con la sesión | Migración inversa nueva |
| U3c | Listar, crear y editar | 420 | `npm run test:e2e` | Crear un borrador a 360 px | Rutas de productos |
| U3d | Publicar, archivar y aviso | 380 | `npm run test:e2e` | Publicar y verlo en la tienda | Acciones de estado y aviso |
| U4a | Guardado de variantes | 400 | `npm run test:db` | Ids y stock conservados | Migración inversa nueva |
| U4b | Editor de variantes en el teléfono | 380 | `npm run test:e2e` | Dos opciones a 360 px | Componente del editor |
| U4c | Vista de escritorio y rechazo desactualizado | 250 | `npm run test:e2e` | Recorrido en escritorio | Tabla y aviso |
| U5 | Atributos en panel y tienda | 400 | `npm test` y `npm run test:db` | Verlos en el detalle público | Migración inversa y componentes |
| U6a | Fotos en la base y Storage | 350 | `npm run test:db` | Registrar un archivo real | Migración inversa nueva |
| U6b | Subida y lectura privada | 420 | `npm run test:e2e` | Subir una foto con ubicación | Acciones y ruta de imágenes |
| U6c | Ordenar, describir y quitar | 330 | `npm run test:e2e` | Cambiar la imagen principal | Acciones de gestión |
| U6d | Vista previa de borradores | 280 | `npm run test:e2e` | Dueño la ve; otro no | Ruta de vista previa |
| U7a | Categorías y marcas en la base | 350 | `npm run test:db` | Crear y eliminar por la API | Migración inversa nueva |
| U7b | Pantalla y navegación variable | 420 | `npm run test:e2e` | Cuarta categoría a 360 px | Reasignar productos antes de revertir |
| U8a | Confirmar ventas en la base | 420 | `npm run test:db` | Dos ventas simultáneas | Exportar datos y migración inversa |
| U8b | Anular y proteger el historial | 320 | `npm run test:db` | `demo:remove` con ventas | Migración inversa nueva |
| U8c | Pantalla "Registrar venta" | 380 | `npm run test:e2e` | Vender 2 de 5 | Ruta de venta nueva |
| U8d | Historial y anulación | 300 | `npm run test:e2e` | Anular y ver stock 5 | Rutas de historial |
| U9 | Cierre y documentación | 100 | Suite completa | Recorrido de [USER] | Solo documentos |

### Orden y paralelismo

```text
U0a → U0b → U1a → U1b → U2a → U2b → U3a → U3b → U3c → U3d → U4a → U4b → U4c
                                                                        │
              ┌───────────────┬──────────────────────┬──────────────────┤
              U5              U6a → U6b → U6c → U6d  U7a → U7b          U8a → U8b → U8c → U8d
              └───────────────┴──────────┬───────────┴──────────────────┘
                                         U9
```

Las ramas 5, 6, 7 y 8 no dependen entre sí en lógica, pero comparten migraciones, el editor y la navegación: se implementan con un solo escritor, en el orden 5, 6, 7, 8. Las ventas (8) se pueden adelantar si el dueño las necesita. U6d muestra atributos solo si U5 ya está.

Referencia visual aprobada por el usuario el 2026-12-30: `demo/diseno/maqueta-panel-pro.html` (local, no versionada). Aplica a las pantallas del panel; no amplía el alcance de las specs.

## Fase 0: preparación y aislamiento de pruebas

- [x] 0.1 **[USER]** Hacer commit de la planificación pendiente y elegir la estrategia de entrega.
- [ ] 0.2 **[USER]** Iniciar Docker. Confirmar o corregir: máximo de 8 fotos por producto y precio 0 permitido al publicar.

### U0a: generación del entorno (PT1, PT3)

- [x] 0.3 Comprobar `--workdir`, `status` en JSON, `migration up` de la CLI 3.8.0, puertos 553xx libres y dos entornos a la vez. Si no conviven, registrar en `openspec/changes/panel-admin/design.md` que se alternan y seguir.
- [x] 0.4 RED `tests/scripts/entorno-pruebas.test.ts`: `project_id` `MoveFit-pruebas`, puertos 553xx, migración marcadora; falla si un reemplazo de `supabase/config.jsonc` (read-only) no encuentra lo esperado.
- [x] 0.5 RED en el mismo archivo (amenaza de procesos): argumento desconocido rechazado; programa y argumentos fijos, sin shell.
- [x] 0.6 GREEN `scripts/pruebas/entorno.ts`, comandos de inicio y detención en `package.json`, `.pruebas/` en `.gitignore`. REFACTOR.
- [ ] 0.7 **[USER]** Commit `test: generar un entorno local de pruebas aislado`.

### U0b: las pruebas usan solo ese entorno (PT1, PT3, PT5)

- [x] 0.8 RED `tests/scripts/ejecutar-pruebas.test.ts`: un proceso que falla da salida distinta de cero; entorno detenido da un mensaje claro; las cuatro variables van al proceso, sin leer ni escribir archivos de entorno.
- [x] 0.9 RED `tests/db/catalog.test.ts` y `tests/scripts/env.test.ts`: desarrollo, equipo remoto, puertos distintos de 55321 y 55322 y base sin marcador se niegan sin cambios.
- [x] 0.10 GREEN `scripts/pruebas/ejecutar.ts`, control de destino en `scripts/catalog/pruebas.ts` y `scripts/catalog/env.ts`, marcador dentro de la transacción de `scripts/catalog/store.ts`.
- [x] 0.11 GREEN: `test:db` y `test:e2e` pasan por el ejecutor en `package.json`; ajustar `playwright.config.ts`, `vitest.db.config.mts`, `tests/db/global-setup.ts`, `tests/e2e/global-setup.ts`, `tests/db/support.ts` y las pruebas con puertos o guardas anteriores (`tests/db/demo.test.ts`, `tests/db/reinicio.test.ts`, `tests/e2e/falla.spec.ts`).
- [x] 0.12 REFACTOR: retirar `assertOnlyDisposableData` de `scripts/catalog/store.ts` y documentar en `README.md`.
- [ ] 0.13 **[USER]** Con datos propios en desarrollo, confirmar que no cambian tras las pruebas y hacer commit `test: usar solo el entorno de pruebas`.

## Fase 1: autorización en la base

### U1a: permisos (AP2, CP1, CP3, CP7)

- [x] 1.1 RED `tests/db/autorizacion.test.ts`: lista exacta de permisos de `authenticated`; dueño, otra cuenta y público; una sola fila de administrador; al quitarla se corta el acceso; `service_role` sin permisos.
- [x] 1.2 GREEN `supabase/migrations/*_administradores.sql`: tabla privada, funciones `es_administrador` y `es_dueno`, permisos por columna y políticas de tablas y Storage (decisiones D2 y D4). REFACTOR.
- [ ] 1.3 **[USER]** Aplicar la migración a la base de desarrollo y hacer commit `feat(panel): limitar la escritura al dueño`.

### U1b: cuenta del dueño (AP3, AP4, PT3, PT5)

- [x] 1.4 Comprobar que, con el registro cerrado, la API de administración crea cuentas, y el efecto de borrar las sesiones.
- [x] 1.5 RED `tests/scripts/cuenta.test.ts`: destino no local, contraseña menor de 12, contraseña como argumento y segundo correo se rechazan.
- [x] 1.6 RED `tests/db/cuenta.test.ts`: alta, recuperación sin duplicar, sesiones cerradas y registro público rechazado.
- [x] 1.7 GREEN `scripts/catalog/cuenta.ts`, `scripts/catalog/cli.ts`, `package.json`, registro cerrado y mínimo de 12 en `supabase/config.jsonc`. REFACTOR.
- [x] 1.8 [P] Documentar alta y recuperación, local y publicada, en `README.md`.
- [ ] 1.9 **[USER]** Detener e iniciar la base local (`npm run db:stop` y `npm run db:start`, que conservan los datos; no usar `db:reset`), crear la cuenta y hacer commit `feat(panel): crear y recuperar la cuenta del dueño`.

## Fase 2: sesión y panel

### U2a: sesión y barrera (AP1, AP2, CP7)

- [x] 2.1 Instalar una versión de `@supabase/ssr` compatible en `package.json`; comprobar `getAll`, `setAll` y encabezados. Pasar `zod` a `dependencies`.
- [x] 2.2 RED `tests/app/proxy.test.ts`: matcher, GET sin sesión redirigido, POST sin redirigir, `private, no-store`.
- [x] 2.3 RED `tests/app/abrir-panel.test.ts` (amenaza de rutas): sin sesión, otra cuenta y dueño retirado no obtienen repositorios; cookies `httpOnly`, `lax`, `secure` en HTTPS.
- [x] 2.4 GREEN `src/adapters/supabase/sesion.ts`, `src/composition/panel.ts`, `src/proxy.ts`. REFACTOR.
- [ ] 2.5 **[USER]** Commit `feat(panel): verificar la sesión del dueño`.

### U2b: pantallas de acceso (AP1, AP2, GC11)

- [x] 2.6 RED `tests/e2e/panel-acceso.spec.ts`: mismo mensaje para clave errónea, correo inexistente y otra cuenta; recarga; salida; menú a 360 px, barra lateral desde `lg`, sin desplazamiento horizontal.
- [x] 2.7 GREEN pantalla y acciones de ingreso y salida en `src/app/panel/ingresar/`.
- [x] 2.8 GREEN marco del panel en `src/app/panel/layout.tsx`: menú de teléfono, barra lateral, lista de secciones, `noindex`, controles de 44 px. REFACTOR.
- [x] 2.9 **[USER]** Commit `feat(panel): ingresar y salir del panel`.

## Fase 3: productos sin opciones

### U3a: reglas de dominio (GC2, GC3, GC5)

- [x] 3.1 [P] RED y GREEN `src/domain/catalog/pesos.ts` con `tests/domain/catalog/pesos.test.ts`.
- [x] 3.2 [P] RED y GREEN `src/domain/catalog/direccion.ts` con `tests/domain/catalog/direccion.test.ts`.
- [x] 3.3 RED y GREEN `validarProducto` y `faltantesParaPublicar` en `src/domain/catalog/edicion.ts`, con `tests/domain/catalog/edicion.test.ts`.
- [x] 3.4 Definir `src/domain/resultado.ts` y el puerto en `src/domain/catalog/administracion.ts`. REFACTOR.
- [x] 3.5 **[USER]** Commit `feat(catalogo): reglas de edición de productos`.

### U3b: guardado atómico (GC2, GC3, GC5, GC10, CP2, CP4, CP6)

- [x] 3.6 Comprobar cómo devuelve PostgREST `message` y `detail` de un `P0001`.
- [x] 3.7 RED `tests/db/productos.test.ts`: alta repetida con el mismo id, atomicidad, versión desactualizada, transiciones de estado, publicación incompleta, slug repetido y estable, costo null e invisible para público y otra cuenta.
- [x] 3.8 GREEN `supabase/migrations/*_productos.sql`: `version`, `costo_centavos`, precio nulable con control diferido, `guardar_producto` y `cambiar_estado_producto`.
- [x] 3.9 RED y GREEN `src/adapters/supabase/errores.ts` y `src/adapters/supabase/administracion.ts`, con `tests/adapters/supabase/administracion.test.ts`. REFACTOR.
- [x] 3.10 **[USER]** Aplicar la migración y hacer commit `feat(panel): guardar productos de forma atómica`.

### U3c: listado y editor (GC1, GC2, GC5, GC11)

- [x] 3.11 RED `tests/e2e/panel-productos.spec.ts`: listado vacío y con tres estados, alta de borrador, error por campo sin perder datos, precios distintos sin unificar, 360 px.
- [x] 3.12 GREEN listado en `src/app/panel/productos/page.tsx` y redirección en `src/app/panel/page.tsx`.
- [x] 3.13 GREEN editor, acción y esquema Zod en `src/app/panel/productos/`: una columna y "Guardar" fijo en el teléfono, dos desde `lg`. REFACTOR.
  - La acción pasa `preciosDistintos` a `validarProducto`, calculado con la ficha guardada: un precio vacío nunca borra precios distintos (probado).
  - Con opciones no se ofrece ni se escribe el stock.
  - Incluye la lectura de categorías y marcas (`clasificacion()`) y la migración que pone primero los productos nuevos.
  - Las pantallas quedaron en `src/app/panel/(marco)/productos/`.
  - Buscador del listado por nombre, pedido por el usuario (GC1): `src/domain/catalog/busqueda.ts` y `listado.tsx`, sin distinguir mayúsculas ni acentos.
- [ ] 3.14 **[USER]** Commit `feat(panel): listar, crear y editar productos`.

### U3d: publicar, archivar y aviso (GC3, CB, PT4)

- [ ] 3.15 RED en `tests/e2e/panel-productos.spec.ts`: publicar, faltantes, archivar, restaurar como borrador, sin borrado.
- [ ] 3.16 RED `tests/contract/catalog-repository.contract.ts`: `origenDelAviso` devuelve demo, muestra o ninguno.
- [ ] 3.17 GREEN acciones de estado en `src/app/panel/productos/`; "Publicar" deshabilitado con cambios sin guardar.
- [ ] 3.18 GREEN reemplazar `esDemo` en `src/domain/catalog/repository.ts`, `src/adapters/supabase/catalog.ts`, `src/adapters/in-memory/catalog.ts`, `src/app/(catalog)/layout.tsx` y `src/app/(catalog)/page.tsx`. REFACTOR.
- [ ] 3.19 **[USER]** Commit `feat(panel): publicar y archivar productos`.

## Fase 4: opciones, variantes y stock

### U4a: guardado de variantes (GC4, GC5, GC10, CP4)

- [ ] 4.1 RED y GREEN `combinarVariantes` en `src/domain/catalog/variantes.ts`, con `tests/domain/catalog/variantes.test.ts`: ids conservados, máximo dos opciones, sin valores repetidos.
- [ ] 4.2 RED `tests/db/variantes.test.ts`: intercambio de valores, reutilización de inactivas, `variante_ajena`, sin borrado, un solo precio.
- [ ] 4.3 GREEN `supabase/migrations/*_variantes.sql` y `src/adapters/supabase/administracion.ts`, con sugerencias. REFACTOR.
- [ ] 4.4 **[USER]** Aplicar la migración y hacer commit `feat(panel): guardar variantes con identidad estable`.

### U4b: editor en el teléfono (GC4, GC11)

- [ ] 4.5 RED `tests/e2e/panel-variantes.spec.ts`: a 360 px, Talle y Color, stock en tres combinaciones, cuarta desactivada, tercera opción rechazada; la tienda ofrece las tres.
- [ ] 4.6 GREEN tarjetas de opciones y variantes en `src/app/panel/productos/`. REFACTOR.
- [ ] 4.7 **[USER]** Commit `feat(panel): editar opciones y stock desde el teléfono`.

### U4c: escritorio y ediciones desactualizadas (GC4, GC10, GC11)

- [ ] 4.8 RED en `tests/e2e/panel-variantes.spec.ts`: tabla desde `md`, escritorio sin superposición, guardar desde una pantalla vieja pide recargar.
- [ ] 4.9 GREEN tabla y aviso de recarga en `src/app/panel/productos/`. REFACTOR.
- [ ] 4.10 **[USER]** Commit `feat(panel): variantes en escritorio y aviso de recarga`.

## Fase 5: atributos

### U5 (GC6, CB, CP4, CP5, CP6)

- [ ] 5.1 RED `tests/db/atributos.test.ts`, `tests/domain/catalog/edicion.test.ts` y `tests/contract/catalog-repository.contract.ts`: orden, nombre repetido, valor vacío, ocultos en borradores.
- [ ] 5.2 GREEN `supabase/migrations/*_atributos.sql`, `src/domain/catalog/product.ts`, `src/domain/catalog/record.ts`, `src/domain/catalog/edicion.ts`.
- [ ] 5.3 GREEN `src/adapters/supabase/catalog.ts`, `src/adapters/supabase/administracion.ts`, `src/adapters/in-memory/sample-catalog.ts`, `scripts/catalog/store.ts`.
- [ ] 5.4 RED `tests/e2e/product.spec.ts`; GREEN editor en `src/app/panel/productos/` y detalle en `src/app/_components/product-detail.tsx`, sin apartado vacío. REFACTOR.
- [ ] 5.5 **[USER]** Aplicar la migración y hacer commit `feat(catalogo): atributos informativos`.

## Fase 6: fotos y vista previa

### U6a: base y Storage (GC7, GC10, CP1, CP4)

- [ ] 6.1 Comprobar los permisos de `authenticated` sobre `storage.objects` desde una función.
- [ ] 6.2 RED `tests/db/fotos.test.ts`: archivo inexistente, novena foto, versión, borrado de archivo solo sin referencias, foto compartida.
- [ ] 6.3 GREEN `supabase/migrations/*_fotos.sql`: las cuatro funciones de fotos y la política de Storage. REFACTOR.
- [ ] 6.4 **[USER]** Aplicar la migración y hacer commit `feat(panel): gestionar fotos en la base`.

### U6b: subida y lectura privada (GC7, GC8, GC11)

- [ ] 6.5 RED `tests/app/panel-imagenes.test.ts` (amenaza de ruta): `..`, foto sin sesión, 404 uniforme y `no-store`.
- [ ] 6.6 RED `tests/e2e/panel-fotos.spec.ts`: foto con ubicación queda reducida y sin metadatos; archivo no admitido rechazado; habilitada tras el primer guardado.
- [ ] 6.7 GREEN `src/adapters/supabase/fotos.ts`, reducción en el navegador y subida firmada en `src/app/panel/productos/`, y `src/app/panel/imagenes/[...ruta]/route.ts`. Comprobar CORS. REFACTOR.
- [ ] 6.8 **[USER]** Commit `feat(panel): subir fotos sin ubicación`.

### U6c: gestión (GC7, GC11)

- [ ] 6.9 RED en `tests/e2e/panel-fotos.spec.ts`: ordenar cambia la principal, texto automático y editable, quitar.
- [ ] 6.10 GREEN acciones y controles táctiles y de teclado en `src/app/panel/productos/`. REFACTOR.
- [ ] 6.11 **[USER]** Commit `feat(panel): ordenar, describir y quitar fotos`.

### U6d: vista previa (GC8)

- [ ] 6.12 RED `tests/domain/catalog/vista-previa.test.ts` y `tests/e2e/panel-vista-previa.spec.ts`: detalle completo, identificado; sin sesión y con otra cuenta no hay contenido ni foto.
- [ ] 6.13 GREEN `vistaPrevia` en `src/domain/catalog/edicion.ts`, rutas base en `src/app/_components/product-detail.tsx`, `src/app/_components/galeria-producto.tsx`, `src/app/_components/option-selector.tsx`, `src/app/_components/href-producto.ts`.
- [ ] 6.14 GREEN `src/app/panel/productos/[id]/vista-previa/page.tsx`. REFACTOR.
- [ ] 6.15 **[USER]** Commit `feat(panel): vista previa de borradores`.

## Fase 7: categorías y marcas

### U7a: base (GC9, CP4, CP5)

- [ ] 7.1 RED `tests/db/clasificacion.test.ts`: nombres repetidos sin distinguir mayúsculas, slug estable, en uso, categoría con subcategorías.
- [ ] 7.2 GREEN `supabase/migrations/*_clasificacion.sql` y `src/adapters/supabase/clasificacion.ts`, con su puerto en `src/domain/catalog/administracion.ts`. REFACTOR.
- [ ] 7.3 **[USER]** Aplicar la migración y hacer commit `feat(panel): guardar categorías y marcas`.

### U7b: pantalla y sitio (GC9, GC11, CB, CP5, PT4)

- [ ] 7.4 RED `tests/e2e/panel-clasificacion.spec.ts`, `tests/e2e/categories.spec.ts` y `tests/e2e/responsive.spec.ts`: seis categorías a 360 px, renombrar conserva la dirección, inicio con una cuarta.
- [ ] 7.5 GREEN `src/app/panel/clasificacion/page.tsx` y sus acciones.
- [ ] 7.6 GREEN navegación variable en `src/app/_components/category-nav.tsx`, `src/app/_components/menu-principal.tsx`, `src/app/_components/portada.ts`, `src/app/(catalog)/page.tsx`.
- [ ] 7.7 RED en `tests/db/catalog.test.ts`; GREEN quitar la suposición de tres categorías en `scripts/catalog/store.ts`, `README.md`. REFACTOR.
- [ ] 7.8 **[USER]** Commit `feat(panel): administrar categorías y marcas`.

## Fase 8: ventas

### U8a: confirmar (RV1–RV4, RV7, CP1–CP4, DI)

- [ ] 8.1 RED y GREEN `src/domain/ventas/venta.ts` y puerto `src/domain/ventas/repositorio.ts`, con `tests/domain/ventas/venta.test.ts`; ajustar `tests/architecture/domain-boundary.test.ts` y `src/domain/README.md`.
- [ ] 8.2 RED `tests/db/ventas.test.ts`: copias de datos, costo null, stock insuficiente completo, total cambiado, doble envío, última unidad simultánea, venta contra edición, público sin acceso.
- [ ] 8.3 GREEN `supabase/migrations/*_ventas.sql` (tablas, referencias `on delete set null`, `registrar_venta`, orden de bloqueo) y `src/adapters/supabase/ventas.ts`. REFACTOR.
- [ ] 8.4 **[USER]** Aplicar la migración y hacer commit `feat(ventas): confirmar ventas y descontar stock`.

### U8b: anular y proteger (RV6, PT2, DC)

- [ ] 8.5 RED `tests/db/anulacion.test.ts`: una sola vez, simultánea, variante inactiva, variante inexistente.
- [ ] 8.6 RED `tests/db/demo.test.ts`, `tests/db/reinicio.test.ts`, `tests/scripts/guarda-reinicio.test.ts`: demo con ventas; reinicio se niega si hay ventas.
- [ ] 8.7 GREEN `supabase/migrations/*_anulacion.sql`, `src/adapters/supabase/ventas.ts`, `scripts/catalog/reset.ts`, `scripts/catalog/store.ts`, `README.md`. REFACTOR.
- [ ] 8.8 **[USER]** Aplicar la migración y hacer commit `feat(ventas): anular ventas y conservar el historial`.

### U8c: registrar venta (RV1, RV3, RV4, GC11, AP2)

- [ ] 8.9 RED `tests/e2e/panel-ventas.spec.ts`: a 360 px, "Registrar venta" siempre visible, varios renglones, total, abandonar sin cambios, errores, "Sin stock" en la tienda.
- [ ] 8.10 GREEN `src/app/panel/ventas/nueva/page.tsx`, acción y esquema; enlace fijo en `src/app/panel/layout.tsx`. REFACTOR.
- [ ] 8.11 **[USER]** Commit `feat(panel): registrar ventas`.

### U8d: historial (RV5, RV6, RV7, GC11)

- [ ] 8.12 RED en `tests/e2e/panel-ventas.spec.ts`: historial vacío, orden, 30 por página, anular con confirmación, sin edición ni borrado.
- [ ] 8.13 GREEN `src/app/panel/ventas/page.tsx` y `src/app/panel/ventas/[id]/page.tsx`, con hora de Argentina. REFACTOR.
- [ ] 8.14 **[USER]** Commit `feat(panel): historial y anulación de ventas`.

## Fase 9: cierre

- [ ] 9.1 RED o comprobación en `tests/e2e/panel-recorrido.spec.ts`: recorrido completo a 360 px, tableta y escritorio; el costo no llega al navegador del visitante; acceso rechazado en cada página y acción (AP2, GC11, CP2).
- [ ] 9.2 Verificar que la aplicación funciona sin clave secreta y que lint, tipos y compilación pasan sin Docker ni variables (CP7, PT3).
- [ ] 9.3 [P] Actualizar `README.md`: uso del panel, comandos, registro cerrado y mínimo en el proyecto alojado (PT5).
- [ ] 9.4 [P] Actualizar `openspec/config.yaml`, `docs/bitacora.md` y `src/domain/README.md` (DI).
- [ ] 9.5 **[USER]** Hacer el recorrido sin ayuda (crear, publicar, vender y ver el stock) y commit `docs: documentar el panel de administración`.

## Fuera de estas tareas

- Probar fotos HEIC y WebP en un iPhone real y revisar el límite de intentos de ingreso: se hace al publicar.
- Contenido editable, ofertas y combos, y estadísticas: cambios posteriores.
