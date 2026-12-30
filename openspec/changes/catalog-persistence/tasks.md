# Tareas: persistencia del catálogo

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | Unas 2.740 líneas propias (diseño); rango plausible 2.750-3.500. Se excluyen el lockfile, las imágenes binarias y los archivos generados por la CLI |
| 400-line budget risk | High para el cambio completo |
| Chained PRs recommended | Yes, como commits secuenciales de unidad de trabajo (no se abren PR) |
| Suggested split | 1, 2a, 2b, 3, 4, 5a, 5b, 6a, 6b, confirmadas en orden en `desarrollo` |
| Delivery strategy | ask-on-risk |
| Chain strategy | stacked-to-main (el valor de guarda más cercano; ver el modelo de ramas) |

Decision needed before apply: No (aprobado el 2026-12-29)
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

**Decisión de tamaño (usuario, 2026-12-29):** la porción 1 insumió unas 1.765 líneas propias frente a una estimación de 380, así que el pronóstico anterior es demasiado bajo; el cambio completo puede llegar a 6.000-8.000. El usuario aceptó commits de más de 400 líneas cuando cada uno contiene una función completa. Mantener exhaustivas las pruebas de acceso y de pérdida de datos y breves las demás, e informar el tamaño antes de cada commit.

**Modelo de ramas:** solo existen `main` y `desarrollo`. Las porciones son commits en `desarrollo`: sin ramas de funcionalidad, PR ni push. El valor de guarda anterior no crea ninguna rama ni fusiona nada en `main`.

**Aprobado:** el usuario aprobó las nueve porciones el 2026-12-29.

**La porción 1 se confirma en dos partes**, porque superaría las 400 líneas propias. La primera parte son las tareas 1.2-1.8, `chore(db): add local supabase tooling`. La segunda parte son las tareas 1.9-1.17, con el mensaje indicado en 1.17.

| Porción | Estimación del diseño | Riesgo de presupuesto | Punto de división si supera 400 |
|---------|-----------------------|-----------------------|---------------------------------|
| 1 Herramientas, esquema, acceso | 380 | High | Herramientas y restricciones (1.1-1.9), luego permisos y RLS |
| 2a Adaptador, escritor, contrato | 350 | High | Adaptador (2.1-2.6), luego escritor, guarda, seed y contrato |
| 2b Composición, errores, e2e, reinicio | 330 | Medium | Reinicio protegido, luego composición y página de error |
| 3 Marca | 180 | Low | No se espera ninguno |
| 4 Subcategorías | 350 | Medium | Datos y contrato, luego páginas y navegación |
| 5a Almacenamiento de imágenes y ruta | 300 | Medium | Esquema y política, luego adaptador y ruta |
| 5b Tarjeta, galería, imágenes de muestra | 230 | Low | No se espera ninguno |
| 6a Archivo demo y validación | 290 | Low | No se espera ninguno |
| 6b Carga, eliminación, aviso | 330 | Medium | Carga y eliminación, luego aviso |

Una porción que excede el presupuesto se informa al usuario antes del commit. Nunca reducirla quitando pruebas, documentación ni comentarios.

### Suggested Work Units

Cada unidad es un commit en `desarrollo`. La reversión es por revert, primero el más reciente, y luego `npm run db:reset`.

| Unidad | Objetivo | Comando de prueba enfocado | Arnés de ejecución | Límite de reversión |
|--------|----------|----------------------------|--------------------|---------------------|
| 1 | Base de datos local con reglas de acceso | `npm run test:db` | `db:start`, `db:reset`, lecturas por API con la clave publicable | `supabase/`, `tests/db/`, `scripts/catalog/env.ts`, scripts `db:*` |
| 2a | La fuente Supabase coincide con la fuente en memoria | `npm run test:db -- tests/db/catalog.test.ts` | `npm run db:seed`; el sitio sigue en memoria | `src/adapters/supabase/`, escritor, ids UUID |
| 2b | Sitio servido desde la base de datos | `npm run test:e2e` | Aplicación compilada, cambio de precio en vivo, servidores defectuosos en 3101 y 3102 | Composición, página de error, preparación e2e, guarda de reinicio |
| 3 | Marca | `npm run test:db` | Tarjeta y detalle en la aplicación compilada | Migración de marcas, campo, interfaz |
| 4 | Subcategorías | `npm run test:e2e` | URL de subcategorías, categoría superior equivocada 404 | Migración de subcategorías, ruta, navegación |
| 5a | Imágenes privadas detrás de la aplicación | `npm run test:db -- tests/db/imagenes.test.ts` | `/imagenes/...` devuelve 200 y 404 | Migración de imágenes, almacén de imágenes, ruta |
| 5b | Imágenes visibles | `npm run test:e2e -- tests/e2e/galeria.spec.ts` | Galería con teclado | Tarjeta, galería, imágenes de muestra |
| 6a | Contrato del archivo demo | `npm test -- tests/scripts/archivo-demo.test.ts` | N/A: solo validación, todavía sin comando | `archivo-demo.ts`, ejemplo, regla de exclusión |
| 6b | Carga, eliminación y aviso de la demo | `npm run test:db -- tests/db/demo.test.ts` | `demo:load` del ejemplo, `demo:remove`, `db:seed` | Comandos, `esDemo`, aviso (eliminar los datos demo antes de revertir) |

## Orden y paralelismo

- Las porciones son estrictamente secuenciales; cada una depende de la anterior. Hay un solo escritor.
- Dentro de una porción, las tareas se ejecutan en orden. Las tareas marcadas **[P]** no dependen entre sí y pueden hacerse en cualquier orden.

## Reglas de trabajo

- **Idioma:** los textos del proyecto van en español. Los nombres ya existentes en inglés se mantienen; los nombres nuevos propios van en español (ASCII, sin acentos ni ñ), según el glosario de `design.md`.
- TDD estricto. Observar RED antes de GREEN y registrar el comando y el fallo. RED es una aserción fallida, o un módulo faltante en la primera prueba de una unidad. Un entorno detenido o un fallo de compilación o de puerto no es RED.
- Las pruebas **guarda** pasan en la primera ejecución por diseño; registrarlas como guardas. Para las políticas de acceso, ejecutar primero la prueba negativa contra un estado temporalmente permisivo.
- Las tareas **[USER]** las hace el usuario. Los agentes se detienen y esperan. Los agentes nunca leen, escriben, imprimen ni comparan archivos `.env*` (incluido `.env.example`), y nunca registran valores de claves.
- No importar `src/composition/catalog.ts` desde pruebas de Vitest.
- Una migración nueva necesita `npm run db:reset`, que borra todos los datos locales.
- Solo local: sin base de datos remota, despliegue ni push.
- **El usuario hace cada commit.** Los agentes nunca preparan ni confirman cambios: en cada compuerta se detienen y le dan al usuario la lista exacta de archivos y el mensaje. Un commit convencional por porción, sin atribución a IA, solo con los archivos de la porción.

### Compuerta aplicada al final de cada porción

1. `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db`, `npm run test:e2e`, `npm run build` terminan con 0 con el entorno en ejecución (solo los comandos que existan en esa porción).
2. El sitio funciona: la aplicación compilada sirve inicio, listado, una categoría y un producto.
3. `README.md` y el contexto de `openspec/config.yaml` describen el estado entregado.
4. `git status --short` no muestra `.env.local`, `.env.tools.local`, `supabase/.temp/`, `supabase/.branches/` ni `demo/`. Los archivos preparados no contienen claves secretas, datos demo, precios reales, marcas reales, teléfonos ni datos de clientes. Excluir `.env.example` de cualquier diff o búsqueda de contenido.
5. Contar las líneas propias agregadas más las eliminadas, incluidos los archivos nuevos, sin preparar cambios; aplicar la regla del pronóstico si supera 400.
6. Detenerse y entregar el commit al usuario.

## Fase 1: Porción 1 - Herramientas, esquema base, acceso

- [x] 1.1 **[USER]** Iniciar Docker Desktop y confirmar que está en ejecución.
- [x] 1.2 **V0, compuerta estricta.** Agregar `supabase` (dev) con versión fija a `package.json`, inicializar `supabase/config.toml` y verificar: `npm ci` instala la CLI; `start`, `status`, `db reset`, `stop` funcionan; `db reset` actúa solo sobre el entorno local; `stop` conserva los datos. Registrar el nombre del archivo de configuración, los nombres de las claves (no los valores), la versión de PostgreSQL (15 o posterior), la disponibilidad después del reinicio, el uso de memoria y los servicios que se pueden deshabilitar. **Detenerse e informar antes de escribir cualquier esquema si algo falla.**
  - Resultado: aprobado. La CLI (3.8.0) crea `supabase/config.jsonc`, no `config.toml`. `auth` debe seguir habilitado, o no se crea ninguna clave publicable ni secreta. Detalles en `apply-progress.md`.
- [x] 1.3 Ignorar `supabase/.temp/`, `supabase/.branches/` y cualquier otro estado local visto en 1.2 en `.gitignore`; confirmar con `git status`. Deshabilitar en `supabase/config.toml` los servicios sin uso y el seed SQL.
- [x] 1.4 Agregar con versión fija `@supabase/supabase-js` (ejecución), `postgres` y `tsx` (dev); agregar a `package.json` los scripts `db:start`, `db:stop`, `db:reset` (CLI simple), `test:db`.
- [x] 1.5 RED: `tests/scripts/env.test.ts` para la regla de solo local (`127.0.0.1`, `localhost`, `[::1]`; host no local y URL de base de datos con cadena de consulta rechazados; variable faltante nombrada sin valores). Ejecutar `npm test -- tests/scripts/env.test.ts`.
- [x] 1.6 GREEN: `scripts/catalog/env.ts` con variables, verificación de solo local y verificación de disponibilidad ("La base de datos local no está en ejecución. Inicie Docker y ejecute npm run db:start.").
- [x] 1.7 **[USER]** Crear a mano `.env.local` (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`), `.env.tools.local` (`SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`) y `.env.example` (los cuatro nombres, sin valores secretos), tomando los valores de `supabase status`.
  - Hecho: el usuario corrigió `SUPABASE_DB_URL`; `npm run test:db` pasó 4/4. Primera parte confirmada como `5adb652`.
- [x] 1.8 Crear `vitest.db.config.mts` (`fileParallelism: false`, alias `@`) y `tests/db/global-setup.ts` (verificar base de datos y API, fallar con estado distinto de cero, nunca omitir); excluir `tests/db/**` en `vitest.config.mts`. Verificar con el entorno detenido que `npm run test:db` falla con el mensaje y que `npm test` pasa. Verificar **V4** (parcial): `tsx` resuelve `@/`, `postgres` ejecuta una transacción, `process.loadEnvFile` conserva las variables ya definidas; si no, usar importaciones relativas o pasar los valores explícitamente.
- [x] 1.9 RED y luego GREEN: en `tests/db/schema.test.ts` y `supabase/migrations/*_base.sql`, crear `categories`, `products`, `variants` (`id uuid`, `price_centavos numeric`, `in_stock` generada, nombre de restricción `products_category`), y luego llevar adelante cada restricción de la Decisión 1 del diseño: estado, origen, precio y stock fraccionarios, negativos o fuera de rango seguro, arreglos de opciones, combinación activa repetida, formato y unicidad del slug. Incluye: estado desconocido rechazado, id de variante estable tras desactivar, las posiciones almacenadas definen el orden. Las filas de prueba se llaman "Test fixture ...".
- [x] 1.10 RED y luego GREEN: se acepta un borrador con solo el nombre; se rechaza un producto publicado sin slug, categoría o descripción; una variante activa con cantidad de valores incorrecta falla al confirmar (trigger diferido en `private`); se acepta una variante inactiva con la forma vieja.
- [x] 1.11 RED y luego GREEN: la migración inserta las tres categorías principales con origen `store`; `tests/db/schema.test.ts` verifica que coincidan con `src/adapters/in-memory/sample-catalog.ts` (solo lectura) en slug, nombre y posición.
- [x] 1.12 RED y luego GREEN: `tests/db/access.test.ts` con la clave publicable. Primer estado: la tabla existe pero `anon` no puede leerla. Luego `private.is_visible`, permisos por columna y políticas para que las filas publicadas sean legibles. Cada caso negativo primero demuestra que la fila oculta existe mediante la conexión directa. Verificar **V1** (el precio es un número JSON; si no, convertir y validar en la conversión de filas) y **V3** (la clave publicable corresponde a `anon`; registrar el límite de filas de la API; si no, usar y documentar la clave local que sí lo haga).
- [x] 1.13 RED y luego GREEN: borrador, archivado, variante inactiva y producto con todas inactivas quedan ocultos, incluidas sus variantes. Verificar **V2**: el helper elude RLS, no se puede llamar como RPC, las políticas funcionan sin un permiso sobre `is_active`; si no, conceder `is_active` y revisar la propiedad.
- [x] 1.14 RED y luego GREEN: seleccionar, filtrar y ordenar por `stock` y `select=*` se deniegan; la disponibilidad sigue al stock puesto en cero; toda inserción, actualización y eliminación se deniega y los datos no cambian.
- [x] 1.15 RED y luego GREEN: guarda estructural en `tests/db/schema.test.ts`: toda tabla de `public` tiene RLS y los privilegios de `anon` son iguales a una lista explícita; `authenticated` y `service_role` no tienen ninguno sobre las tablas del catálogo.
- [x] 1.16 [P] Documentar en `README.md`: requisito previo de Docker, nombres de las variables env, `db:*`, `test:db`, qué verificaciones necesitan el entorno y que un reinicio directo con la CLI borra los datos. Actualizar `openspec/config.yaml`.
- [ ] 1.17 Compuerta. Además, verificar que `npm ci` con Docker detenido (**[USER]** detiene y reinicia Docker) deja el lockfile sin cambios. Commit `feat(db): add local catalog schema with access rules`.
  - Compuerta aprobada. Pendiente: el commit del usuario, y `npm ci` con el propio Docker detenido (hasta ahora se ejecutó solo con el entorno de este proyecto detenido).

## Fase 2: Porción 2a - Adaptador, escritor, contrato

- [x] 2.1 RED: `tests/adapters/supabase/config.test.ts`: variable faltante nombrada sin valores; se rechaza una clave publicable que empieza con `sb_secret_`.
- [x] 2.2 GREEN: `src/adapters/supabase/config.ts` (`readSupabaseConfig`), sin validación al importar.
- [x] 2.3 RED: `tests/adapters/supabase/client.test.ts` con un `fetch` que registra llamadas: las de base de datos y de Storage usan `cache: "no-store"` y un tiempo de espera de 5 s. Luego GREEN: `src/adapters/supabase/client.ts` (`persistSession: false`). Verificar **V4** (parte de fetch); si no, envolver las llamadas que lo omiten.
- [x] 2.4 RED: `tests/adapters/supabase/catalog.test.ts` para la conversión de filas (`in_stock` a availability, `createProduct`, un error de la API se lanza mediante `unwrap`).
- [x] 2.5 RED: en el mismo archivo, una fila mal formada se omite de las listas, se informa mediante `onInvalidProduct(slug, error)` y lanza al pedirla por slug.
- [x] 2.6 GREEN y luego REFACTOR: `src/adapters/supabase/catalog.ts`, nombrando las columnas explícitamente y ordenando por `position, id`.
- [x] 2.7 Agregar `origin` (`DataOrigin`) a `CatalogSeed` en `src/domain/catalog/record.ts`; reemplazar los ids de variante legibles por UUID fijos en `src/adapters/in-memory/sample-catalog.ts` y actualizar `tests/e2e/product.spec.ts`. `npm test` y `npm run test:e2e` siguen en verde.
- [x] 2.8 RED: `tests/db/catalog.test.ts` ejecuta `tests/contract/catalog-repository.contract.ts` (solo lectura) contra el adaptador de Supabase; sin cambios de aserciones. Se espera que falte el escritor.
- [x] 2.9 RED: en `tests/db/catalog.test.ts`, casos de la guarda de pruebas: cualquier producto `store` detiene la ejecución con hasta cinco nombres, nunca sugiere un reinicio y no cambia nada; en otro caso, cualquier producto `demo` la detiene y nombra `demo:remove`, las pruebas y `demo:load`. Las categorías principales se ignoran.
- [x] 2.10 GREEN: `scripts/catalog/store.ts` (una transacción sobre `postgres`, vaciado, escritura, guarda); conectar la guarda, el vaciado y la restauración en `tests/db/global-setup.ts`. El contrato pasa en ambas fuentes.
- [x] 2.11 RED: casos de seed: `db:seed` reemplaza solo los datos `sample`, deja las filas `store`, restaura las categorías principales faltantes; con el entorno detenido termina con estado distinto de cero y el mensaje.
- [x] 2.12 GREEN: comando seed de `scripts/catalog/cli.ts` y script `db:seed` en `package.json`; verificar que un reinicio limpio más el seed da el catálogo ficticio sin filas demo.
- [x] 2.13 [P] Documentar `db:seed` y la guarda de pruebas en `README.md`; actualizar `openspec/config.yaml`.
- [x] 2.14 Compuerta. Commit `feat(catalog): add supabase adapter and catalog writer`.
  - Compuerta aprobada. Commit `6c79d40`.

## Fase 3: Porción 2b - Composición, página de error, E2E, reinicio protegido

- [x] 3.1 RED: `tests/scripts/guarda-reinicio.test.ts`: cada fila de la tabla de reinicio de la Decisión 7 como una decisión pura (estado más opción), argumentos desconocidos rechazados, se aplica la regla de solo local. Ninguna prueba ejecuta un reinicio real.
- [x] 3.2 GREEN: reinicio protegido en `scripts/catalog/cli.ts` (un comando fijo `supabase db reset` y luego el seed esperando hasta 60 s); apuntar `db:reset` a él; opción `-- --borrar-datos-store`.
- [x] 3.3 Mover la compilación al script `test:e2e` y agregar la preparación e2e (verificar el entorno, guarda, vaciado, seed) y la restauración en `package.json` y `playwright.config.ts`. Las especificaciones e2e existentes siguen en verde contra la fuente en memoria.
- [x] 3.4 RED: `tests/e2e/datos-en-vivo.spec.ts`: un cambio de precio privilegiado y un archivado aparecen en la siguiente solicitud (el listado lo omite, la URL es 404) sin recompilar.
- [x] 3.5 RED: `tests/e2e/falla.spec.ts` con servidores adicionales en 3101 (puerto cerrado) y 3102 (configuración vacía), esperando sobre `port`: listado, categoría y producto devuelven 500 con texto en español, sin producto de muestra ni mensaje de error interno; un producto desconocido en el servidor sano sigue dando 404. Verificar **V6**: la variable vacía no se reemplaza desde `.env.local`, tres servidores entran en memoria; si no, ejecutar los servidores defectuosos de a uno.
- [x] 3.6 GREEN: `src/composition/catalog.ts` con `await connection()` y catálogo Supabase diferido; `src/app/error.tsx` (cliente, español neutro, "Reintentar", nunca `error.message`). Leer antes la documentación de errores de Next.js en `node_modules/next/dist/docs/`. Sin recurrir a datos de muestra.
- [x] 3.7 **V5, condición de detención.** Verificar el estado 500 y el texto visible en español para página, layout y configuración ausente, y el 404 con un layout async. Si falla, **detener la porción 2b** para un rediseño o una decisión sobre la especificación e informar qué aparece sin JavaScript.
  - **Condición de detención activada (2026-12-29).** El estado 500 es correcto y el texto en español se ve con JavaScript; sin JavaScript la página queda en blanco. El 404 sin JavaScript también, igual que en `HEAD`. **Decisión del usuario (2026-12-29):** se acepta el límite sin JavaScript y se registra en la especificación. Detalles en `apply-progress.md`.
- [x] 3.8 Verificar que `npm run build` tiene éxito con Docker detenido y las cuatro variables vacías en el shell; `npm run lint`, `typecheck`, `npm test` también pasan. Verificar que `npm run dev` sirve la página de inicio en español y que la aplicación funciona sin los valores de `.env.tools.local` en su proceso.
  - Limitación: no se detuvo Docker ni el entorno; la compilación se probó con las cuatro variables vacías en el shell.
- [x] 3.9 [P] Documentar en `README.md` el reinicio protegido, los requisitos previos de e2e, que las pruebas pueden eliminar datos demo y el desvío directo por la CLI; actualizar `openspec/config.yaml`.
- [x] 3.10 Compuerta. Commit `feat(catalog): servir el catálogo desde la base de datos local`.
  - Compuerta aprobada. Commit `2266134`.

## Fase 4: Porción 3 - Marca

- [x] 4.1 RED y luego GREEN: `marca: string | null` en `tests/domain/catalog/product.test.ts`, `src/domain/catalog/{product,record}.ts`.
- [x] 4.2 RED: casos de marca en `tests/contract/catalog-repository.contract.ts` (con y sin; las claves públicas exactas agregan `marca`, sin debilitar nada). RED en ambas fuentes.
- [x] 4.3 RED: `tests/db/{schema,access}.test.ts`: nombre de marca único sin distinguir mayúsculas; la marca solo de un borrador queda oculta; escrituras denegadas; lista de privilegios actualizada.
- [x] 4.4 GREEN: `supabase/migrations/*_marcas.sql`, ambos adaptadores, `scripts/catalog/store.ts` (la guarda y la verificación de reinicio incluyen marcas `store`; el seed reutiliza por `lower(nombre)`), marca ficticia en los datos de muestra.
- [x] 4.5 RED y luego GREEN: marca en tarjeta y detalle, ninguna y sin etiqueta vacía cuando no hay: `tests/e2e/listing.spec.ts`, `tests/e2e/product.spec.ts`, `src/app/_components/{product-card,product-detail}.tsx`.
- [x] 4.6 [P] Actualizar `README.md` y `openspec/config.yaml`.
- [x] 4.7 Compuerta. Commit `feat(catalog): agregar marcas de productos`.
  - Compuerta aprobada. Commit `74a2eda`.

## Fase 5: Porción 4 - Subcategorías

- [x] 5.1 **[USER]** Confirmar la respuesta del dueño: ¿alcanza un nivel de subcategoría para la indumentaria? Sin respuesta, usar un nivel y registrarlo como valor por defecto. Una respuesta distinta detiene la porción para actualizar el diseño.
  - Un solo nivel (Indumentaria > Mujer, Hombre). **Confirmado por el usuario el 2026-12-29.**
- [x] 5.2 RED: `tests/db/schema.test.ts`: subcategoría de otra categoría rechazada, segundo nivel rechazado, subcategoría sin categoría rechazada, unicidad de slug entre hermanas.
- [x] 5.3 GREEN, verificar **V7**: `supabase/migrations/*_subcategorias.sql` (quitar `products_category`; claves compuestas; permisos). Si una columna generada no puede ser destino de clave foránea, usar un trigger; si falla la incrustación mediante `products_categoria_principal`/`products_subcategoria`, unir las categorías en el adaptador.
- [x] 5.4 RED: casos de contrato y de dominio: `CategoriaPrincipal` con subcategorías ordenadas, `subcategoria` en los productos, la lista de la categoría superior incluye los productos directos y descendientes una sola vez en orden global, la lista hija solo los propios, producto sin subcategoría. Cambiar el helper `slugs()` para que no pase filtro sin slug; aserciones sin cambios.
- [x] 5.5 GREEN: `src/domain/catalog/{product,record,repository}.ts`, ambos adaptadores, `scripts/catalog/store.ts` (la guarda y el reinicio incluyen subcategorías `store`; reutilización por categoría superior y slug), datos de muestra con un producto en subcategoría junto a uno directo; pruebas de acceso y lista de privilegios.
- [x] 5.6 RED: `tests/e2e/categories.spec.ts` y `product.spec.ts`: URL directa de subcategoría, título `<Sub> - <Categoría> | MoveFit`, aviso, enlace a la categoría superior; subcategoría vacía 200 con mensaje; desconocida, categoría superior equivocada y subcategoría como categoría dan 404; la navegación muestra las subcategorías de la categoría actual; el inicio muestra solo las principales; el producto enlaza su subcategoría o no muestra etiqueta.
- [x] 5.7 GREEN y luego REFACTOR: `src/app/(catalog)/categorias/[slug]/[subcategoria]/page.tsx`, página de categoría, `src/app/_components/{category-nav,product-detail}.tsx`, `src/app/page.tsx` si hace falta.
- [x] 5.8 RED y luego GREEN (o **guarda**): en `tests/e2e/datos-en-vivo.spec.ts`, una marca, subcategoría, nombre de opción y valor nuevos almacenados con acceso privilegiado aparecen sin recompilar; eliminarlos después.
- [x] 5.9 [P] Actualizar `README.md` y `openspec/config.yaml`.
- [x] 5.10 Compuerta. Commit `feat(catalog): agregar páginas de subcategoría`.
  - Compuerta aprobada. Commit `a82580b`.

## Fase 6: Porción 5a - Almacenamiento de imágenes, adaptador, ruta

- [x] 6.1 Sondeo **V8** antes de construir: bucket creado por migración; descarga privada con la clave publicable bajo RLS; el optimizador lee un `/imagenes/...` relativo; cómo informa Storage lo inexistente y lo denegado; si `db reset` borra los archivos; URL firmada posible para una imagen visible e imposible para la de un borrador. Si falla la creación del bucket, declararlo en la configuración; si falla el acceso privado, detenerse e informar, y luego usar el bucket público con nombres por hash detrás de la ruta y documentar el límite.
  - **V8 aprobada**, sin alternativas. `db reset` no borra los archivos. Detalles en `apply-progress.md`.
- [x] 6.2 RED y luego GREEN: `imagenes` (`ruta`, `textoAlternativo`) en dominio, registro, contrato y pruebas de producto (solo registros; orden conservado; lista vacía; claves públicas exactas actualizadas).
- [x] 6.3 RED: `tests/db/{imagenes,access,schema}.test.ts`: check del formato de ruta; los registros y archivos de imagen de borradores y archivados no se pueden leer ni listar; los publicados sí; subida, reemplazo y eliminación denegados; límites del bucket (5 MB, JPEG, PNG, WebP; sin SVG). Ejecutar primero contra un estado permisivo.
- [x] 6.4 GREEN: `supabase/migrations/*_imagenes.sql` (tabla, bucket privado, permisos, política), ambos adaptadores, `scripts/catalog/store.ts`.
- [x] 6.5 RED: `tests/e2e/imagenes.spec.ts` con una imagen ficticia almacenada por la prueba: ruta 200 con el tipo almacenado, `nosniff`, `Cache-Control: public, max-age=3600`; ruta no válida, faltante y oculta dan 404; la solicitud al optimizador tiene éxito; un fallo de Storage da 500.
- [x] 6.6 GREEN: `AlmacenImagenes` en `src/domain/catalog/repository.ts`, `src/adapters/supabase/almacen-imagenes.ts`, `obtenerAlmacenImagenes()` en `src/composition/catalog.ts`, `src/app/imagenes/[...ruta]/route.ts` (coincidencia completa con la expresión regular).
- [x] 6.7 [P] Documentar en `README.md` el límite de las imágenes archivadas (caché del optimizador, URL firmadas); actualizar `openspec/config.yaml`.
- [x] 6.8 Compuerta. Commit `feat(catalog): servir imágenes privadas de productos`.
  - Compuerta aprobada. Commit `62fded1`.

## Fase 7: Porción 5b - Tarjeta, galería, imágenes de muestra

- [x] 7.1 RED: `tests/db/imagenes.test.ts`: los archivos de muestra de `scripts/catalog/imagenes-muestra/` tienen como nombre su SHA-256; el seed los sube y es repetible.
- [x] 7.2 GREEN: `scripts/catalog/imagenes.ts`, `scripts/catalog/imagenes-muestra/*.png` neutras, datos de muestra con un producto con varias imágenes y uno sin ninguna; `db:seed` las sube.
- [x] 7.3 RED: `tests/e2e/galeria.spec.ts` (y el texto alternativo del listado): primera imagen en tarjeta y detalle; marcador de posición con el texto actual; alt `<producto>: <texto_alternativo>` o `<producto>, imagen 2 de 3`; elegir la tercera conserva `variante`, los enlaces de opción conservan `imagen`; `aria-current`; solo teclado con foco visible; una sola imagen no muestra controles; un `imagen` no válido o repetido muestra la primera.
- [x] 7.4 RED: un registro cuyo archivo falta mantiene la página en 200, utilizable, con su texto alternativo.
- [x] 7.5 GREEN y luego REFACTOR: `src/app/_components/{galeria-producto.tsx,href-producto.ts,product-card.tsx,product-detail.tsx,option-selector.tsx}` y `src/app/(catalog)/productos/[slug]/page.tsx`; los enlaces usan `replace`, `scroll={false}`, `prefetch={false}`.
- [x] 7.6 Verificación visual y de accesibilidad a 360 px y 1280 px, con capturas fuera del repositorio.
- [x] 7.7 [P] Actualizar `README.md` y `openspec/config.yaml`.
- [x] 7.8 Compuerta. Commit `feat(catalog): agregar galería de imágenes de productos`.
  - Compuerta aprobada. Commit `22e982a`.

## Fase 8: Porción 6a - Archivo demo, validación, ejemplo

- [x] 8.1 Agregar `/demo/` a `.gitignore` antes de que exista cualquier archivo demo; verificar con `git check-ignore demo/catalogo.json`. Agregar `zod` (dev) con versión fija.
- [x] 8.2 RED: `tests/scripts/archivo-demo.test.ts` (carpeta temporal, solo datos ficticios): cada error informa su ubicación; claves desconocidas y stock por variante rechazados; precio negativo, combinación repetida, slug incorrecto, categoría desconocida, afirmación prohibida; archivo o foto faltante nombrados; foto de más de 5 MB o contenido que no coincide con la extensión; nombres de archivo con separadores o `..` rechazados.
- [x] 8.3 GREEN: `scripts/catalog/archivo-demo.ts` (versión de formato 1, `stockProvisorio` como único stock y nombrado como valor provisorio, `precioArs` a centavos, marca, subcategoría, opciones e imágenes opcionales; lista de afirmaciones prohibidas).
- [x] 8.4 [P] RED y luego GREEN: `scripts/catalog/ejemplo-demo/**` (catálogo ficticio y foto neutra) se valida sin ningún archivo no versionado; un producto sin opciones sigue sin opciones.
- [x] 8.5 [P] Documentar en `README.md` el formato del archivo y el stock provisorio; actualizar `openspec/config.yaml`.
- [x] 8.6 Compuerta. Commit `feat(demo): agregar validación y ejemplo del archivo demo`.
  - Compuerta aprobada. Confirmada en `7a1497e` (su mensaje dice galería) y `b099052` (`zod` y `.gitignore`).

## Fase 9: Porción 6b - Carga, eliminación, aviso

- [x] 9.1 RED: `tests/db/demo.test.ts` (solo datos ficticios): destino no local y entorno detenido terminan con estado distinto de cero y no cambian nada (carga y eliminación); un archivo no válido o una foto faltante no cambian filas ni objetos; el ejemplo se carga y se puede recorrer mediante el adaptador.
- [x] 9.2 RED: cargar dos veces da los mismos ids, valores y orden sin duplicados; un archivo editado quita los productos eliminados; los productos `sample` se eliminan; `db:seed` se rechaza mientras exista la demo; la preparación y el reinicio nunca cargan datos demo.
- [x] 9.3 RED: la marca y la subcategoría compartidas con un producto `store` sobreviven sin cambios a la carga, la eliminación y una segunda carga, con una advertencia si el archivo difiere; conflicto de slug con `store` rechazado; la eliminación borra solo las filas demo y los objetos `demo/`, conserva los archivos locales y tiene éxito cuando no hay nada que eliminar.
- [x] 9.4 GREEN: carga y eliminación en `scripts/catalog/{cli,store,imagenes}.ts` (secuencia de carga del diseño, disponibilidad de base de datos, API y Storage, reversión de las subidas nuevas); agregar `demo:load` y `demo:remove` a `package.json`.
- [x] 9.5 RED y luego GREEN: `esDemo()` en `src/domain/catalog/repository.ts`, el contrato y ambos adaptadores (verdadero solo con un producto `demo` visible; `origin` nunca en `Product`).
- [x] 9.6 RED: `tests/e2e/aviso-demo.spec.ts`: aviso de muestra; aviso de demostración en listado, categoría, subcategoría y producto después de cargar el ejemplo; aviso de muestra después de eliminar y hacer seed (recargar las páginas).
- [x] 9.7 GREEN: `src/app/(catalog)/layout.tsx` async con los dos textos de aviso del diseño.
- [x] 9.8 Verificar la independencia de las pruebas: registrar los resultados sin `demo/catalogo.json`; colocar uno no válido (solo si no existe ninguno), volver a ejecutar todos los comandos de pruebas, esperar resultados idénticos y luego borrarlo.
- [x] 9.9 Verificar el flujo del README desde una base de datos reiniciada: `demo:load -- scripts/catalog/ejemplo-demo/catalogo.json`, revisar el sitio, `demo:remove`, `db:seed`.
- [x] 9.10 [P] Documentar en `README.md` los comandos demo, recargar antes de capturar y que el reinicio y las pruebas pueden eliminar datos demo; actualizar `openspec/config.yaml`.
- [ ] 9.11 Compuerta, más `npm ci` con un lockfile limpio y `npm run lint`, `typecheck`, `npm test`, `build` con Docker detenido. Commit `feat(demo): cargar y eliminar el catálogo demo local`.
  - Compuerta aprobada. Sin comprobar: `npm ci`, `lint`, `typecheck`, `npm test` y `build` con el propio Docker detenido (se ejecutaron con el entorno del proyecto detenido y las variables vacías). Pendiente: el commit del usuario.

## Fase 10: Contenido demo local (sin commit)

Todo lo de aquí queda en `demo/`, ignorado por git. Nada de ello pasa a archivos versionados ni a entradas de memoria.

- [ ] 10.1 **[USER]** Proporcionar el catálogo público del cliente como un archivo local en `demo/`.
- [ ] 10.2 Confirmar que `git status` no enumera nada bajo `demo/`. Transcribir el catálogo a `demo/catalogo.json`: solo lo que indica el origen, sin inventar talles ni colores, stock provisorio y descripciones sin afirmaciones de salud o rendimiento.
- [ ] 10.3 Extraer las fotos a `demo/imagenes/` si su calidad lo permite; si no, omitir las imágenes y avisar al usuario.
- [ ] 10.4 Comparar manualmente nombres, precios y opciones con el origen y revisar cada descripción; enumerar las dudas para el usuario.
- [ ] 10.5 Ejecutar `npm run demo:load`, recargar el sitio, confirmar el aviso de demostración y revisar páginas al azar. Para ejecutar pruebas después: `demo:remove`, pruebas, `demo:load`.
- [ ] 10.6 **[USER]** Revisar la demo cargada antes de tomar capturas o videos; sin publicación.

## Cobertura de escenarios

CP = catalog-persistence, CB = catalog-browsing, DC = demo-catalog, PT = project-tooling.

| Escenario | Tareas |
|-----------|--------|
| CP: cambio de datos en la siguiente solicitud; el cambio de estado surte efecto | 3.4 |
| CP: una suite, dos fuentes | 2.8, 2.10 |
| CP: valores nuevos solo con datos | 5.8 |
| CP: estado desconocido; orden almacenado; la variante conserva el id | 1.9 (el orden también 2.10) |
| CP: precio o stock no válidos | 1.9 |
| CP: asignación de categoría no válida | 5.2 |
| CP: borrador incompleto oculto | 1.10, 1.13 |
| CP: publicado sin variante activa | 1.13, 2.8 |
| CP: productos ocultos y registros hijos ilegibles | 1.13, 6.3 |
| CP: datos publicados legibles | 1.12, 6.3 |
| CP: lectura de stock denegada; la disponibilidad sigue al stock | 1.14 |
| CP: toda escritura rechazada | 1.14, 4.3, 6.3 |
| CP: sin credencial privilegiada | 2.1, 3.8 |
| CP: imagen almacenada servida | 6.5, 7.3 |
| CP: imágenes de borradores no descubribles; archivo de imagen faltante | 6.3; 7.4 |
| CP: base de datos no disponible; fallo frente a desconocido; sin configuración en ejecución | 3.5, 3.7 |
| CP: sin configuración al compilar | 3.8 |
| CP: base de datos nueva | 2.12, 7.2 |
| CB: solo una categoría; URL de categoría compartida; categoría sin productos | `categories.spec.ts` y `empty-category.test.ts` existentes, mantenidos en verde en 3.3; 5.6 |
| CB: sin subcategoría; categoría superior con descendientes; solo subcategoría | 5.4, 5.6 |
| CB: subcategoría vacía o desconocida; llegar a una subcategoría | 5.6 |
| CB: abre el listado; listado sin productos | `listing.spec.ts` y `product-grid.test.ts` existentes, mantenidos en verde en 3.3 |
| CB: marca y primera imagen | 4.5, 7.3 |
| CB: sin marca, subcategoría ni imagen; datos opcionales ausentes | 4.5, 5.6, 7.3 |
| CB: URL de producto compartida; todo sin stock; variante única; selección con teclado; lector de pantalla; del inicio a un producto; volver | `product.spec.ts` y `home.spec.ts` existentes, mantenidos en verde en 2.7 y en cada compuerta; 7.6 |
| CB: galería de imágenes; galería con teclado | 7.3, 7.6 |
| CB: aviso de muestra | E2E existente, 9.6 |
| CB: aviso de demostración; aviso después de eliminar | 9.6, 9.7 |
| CB: los comportamientos se pueden demostrar | 4.4, 5.5, 7.2 |
| DC: preparación sin demo; carga válida | 9.2; 9.1 |
| DC: destino no local; base de datos detenida | 9.1 |
| DC: los archivos no son candidatos a commit; el ejemplo en un clon limpio | 8.1; 8.4, 9.9 |
| DC: entrada no válida; foto o archivo faltante | 8.2, 9.1 |
| DC: cargar dos veces; archivo editado; demo sola; seed sobre la demo | 9.2 |
| DC: volver a los datos ficticios; eliminar junto a datos; nada que eliminar | 9.3, 9.9 |
| DC: opciones no inventadas; stock provisorio | 8.3, 8.4, 9.6 |
| DC: revisión manual del contenido | 10.4 |
| DC: pruebas sin y con archivo demo | 9.8 |
| PT: instalación limpia; instalar con Docker detenido | 1.2, 1.17, 9.11 |
| PT: todas las verificaciones pasan; servidor de desarrollo; fallo informado | Compuertas; 3.8; cada tarea RED |
| PT: verificaciones sin Docker | 3.8, 9.11 |
| PT: pruebas de base de datos sin base de datos | 1.8 |
| PT: seguir el README; instrucciones de la demo | 1.16, 3.9, 9.9, 9.10 |
| PT: archivos locales y estado de la base de datos sin versionar | 1.3, 8.1, cada compuerta |

**Escenarios sin asignar:** ninguno. **Cobertura parcial:** "listado sin productos" se demuestra solo a nivel de componente; los escenarios de "clon limpio" se aproximan en esta máquina (base de datos reiniciada, `npm ci`).
