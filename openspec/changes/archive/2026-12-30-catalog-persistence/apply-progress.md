# Progreso de apply: persistencia del catálogo

**Modo**: TDD estricto (`npm test`, Vitest)
**Entrega**: commits ordenados en `desarrollo` (stacked-to-main), `exception-ok` para la porción 2a. La porción 1 está confirmada como `5adb652`, `9ce3220` y `de919ef`. El agente no hizo ningún commit.
**Hecho**: 1.1 a 1.16, 2.1 a 2.14 (porción 2a en `6c79d40`), 3.1 a 3.10 (porción 2b en `2266134`), 4.1 a 4.7 (porción 3 en `74a2eda`), 5.1 a 5.10 (porción 4 en `a82580b`), 6.1 a 6.8 (porción 5a en `62fded1`), 7.1 a 7.8 (porción 5b en `22e982a`), 8.1 a 8.6 (porción 6a en `7a1497e` y `b099052`), 9.1 a 9.10 y la compuerta de 9.11 (porción 6b en `700d801`), 10.1 a 10.5 (fase 10, sin commit de la demo). **Pendiente**: `npm ci` y compilación con Docker detenido (1.17, 3.8, 9.11); 10.6, la revisión del usuario.

## V0 (tarea 1.2): aprobada

| Ítem | Comando | Observado |
|------|---------|-----------|
| CLI con versión fija, se instala con `npm ci` | `npm install --save-dev --save-exact supabase@3.8.0`, `npm ci` | Salida 0, `supabase --version` 3.8.0, lockfile sin cambios, sin necesidad de script de instalación |
| Archivo de configuración | `supabase init` | `supabase/config.jsonc` (no `config.toml`), más `supabase/.gitignore` y `supabase/README.md` |
| `start` | `supabase start` | Salida 0; contenedores db, kong, rest, storage, auth |
| `status` | `supabase status -o env` | Salida 0; nombres `API_URL`, `DB_URL`, `REST_URL`, `GRAPHQL_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `JWT_SECRET` |
| `stop` conserva los datos | Tabla descartable, `stop`, `start` | La fila seguía presente |
| `db reset` es solo local | `db reset --help`, `db reset` | Local por defecto (de lo contrario hace falta `--remote`), proyecto no vinculado, la tabla descartable desapareció, el otro contenedor sin cambios |
| PostgreSQL | `show server_version` | 17.12 |
| Disponibilidad tras el reinicio | Solicitudes a REST y Storage justo después de que terminó la CLI | Ambas respondieron al primer intento; el reinicio tardó 13 s |
| Memoria (en reposo) | `docker stats` | Unos 356 MiB entre los cinco contenedores |
| Disco | `df -h /c` | 25 GB libres antes, 21 GB después |
| Servicios deshabilitados | `config.jsonc` | realtime, studio, servidor de correo local, protocolo S3, almacenamiento vectorial, edge runtime, analytics, seed SQL (el pooler ya estaba apagado) |

**Hallazgo**: `auth` debe seguir habilitado. Con él deshabilitado, `status` no imprimió ninguna clave publicable ni secreta.

## TDD Cycle Evidence

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|-------|-------------------|------|------------------|-----|-------|---------------|----------|
| 1.2 | ninguno | Herramientas | 104/104 | Omitido: compuerta de verificación | Tabla V0 | Omitido: estructural | No hizo falta |
| 1.3 | ninguno | Configuración | N/A | Omitido: solo configuración | `git status` sin estado local | Omitido: estructural | No hizo falta |
| 1.4 | ninguno | Configuración | 104/104 | Omitido: solo configuración | Los scripts se ejecutan | Omitido: estructural | No hizo falta |
| 1.5, 1.6 variables y regla de solo local | `tests/scripts/env.test.ts` | Unitaria | N/A (nuevo) | `Cannot find module '../../scripts/catalog/env'` | 18/18 | 3 hosts locales, 10 destinos rechazados, 2 casos de variables faltantes | No hizo falta |
| 1.6 desacuerdo entre URL y driver | mismo | Unitaria | 18/18 | 2 fallaron: `Expected readLocalEnv to throw.` | 20/20 | `#` y `?` final | La verificación de consulta se integró en una prueba |
| 1.6 disponibilidad | mismo | Unitaria | 20/20 | 7 fallaron: `assertReachable is not a function`, mensaje `undefined` | 27/27 | 200, 401, 503, puerto de API cerrado, base de datos que falla, sonda por defecto de la base | No hizo falta |

Después de 1.6: `npm test` 131/131 (10 archivos), `npm run lint` salida 0, `npm run typecheck` salida 0.

## Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm test -- tests/scripts/env.test.ts`: 27 pasaron |
| Arnés de ejecución | `assertReachable` con valores de `supabase status`, ejecutado con `tsx`: imprime el mensaje de "no está en ejecución" con el entorno detenido y "reachable" con él activo. `npm run db:stop`, `db:start`, `db:reset` salida 0 |
| Límite de reversión | `supabase/`, `scripts/catalog/env.ts`, `tests/scripts/env.test.ts`, `tests/db/`, `vitest.db.config.mts`, los cambios de `vitest.config.mts`, `README.md`, `package.json` y lockfile, el bloque de `.gitignore` |

## Tarea 1.8

| Verificación | Observado |
|--------------|-----------|
| `npm test -- tests/scripts/env.test.ts` (cargador) | RED: 5 fallaron (`loadLocalEnv is not a function`, `ENV_FILES` undefined). GREEN: 32/32 |
| `tests/db/environment.test.ts` | Guarda: 4 pruebas, pasaron en la primera ejecución con una URL de base de datos corregida |
| `npm run test:db`, entorno activo, archivos del usuario | Salida 1, mensaje de "no está en ejecución": la verificación de la base de datos devuelve `3D000` |
| `npm run test:db`, `SUPABASE_DB_URL` sobrescrita con la de `status` | 4/4, salida 0 |
| `npm run test:db`, entorno detenido | Salida 1, "La base de datos local no está en ejecución. Inicie Docker y ejecute npm run db:start." |
| `npm test`, entorno detenido | 136/136 (pruebas de base de datos excluidas) |
| V4: `tsx` resuelve `@/`; `postgres` ejecuta y revierte una transacción | Sonda temporal, todo verdadero; sonda eliminada |
| V4: `process.loadEnvFile` conserva una variable definida | Prueba unitaria y la ejecución con sobrescritura |
| Archivo env faltante | Prueba unitaria: el mensaje nombra las variables faltantes |
| `lint`, `typecheck`, `build` | Salida 0 |

Vitest no carga por sí mismo los archivos `.env` en `process.env`; solo lo hace `loadLocalEnv`.

## Desviaciones de V0 y del diseño

- El archivo de configuración es `supabase/config.jsonc`; el diseño y la tarea 1.2 esperaban `config.toml`.
- `auth` sigue habilitado aunque la aplicación no lo usa: la CLI crea las claves publicable y secreta solo así.
- Los scripts `db:*` no desactivan la telemetría de la CLI: una forma multiplataforma necesita un script envoltorio. El README nombra `npx supabase telemetry disable`.
- Una URL de base de datos errónea produce el mismo mensaje de "no está en ejecución" que un entorno detenido.

## Notas para tareas posteriores

- La sonda por defecto de la base de datos tiene prueba unitaria solo para el fallo; el éxito lo cubre el arnés de ejecución.
- Se ejecutó `npm ci` después de agregar la CLI. Después de la tarea 1.4 solo se ejecutó `npm ci --dry-run`; la tarea 1.17 repite la verificación completa.
- npm 11.20 advierte que `esbuild@0.28.2` (de `tsx`) tiene un `postinstall` no cubierto por `allowScripts`. No se aprobó; `tsx` funciona.
- La CLI tiene la telemetría habilitada por defecto. La mayoría de los comandos del agente fijan `DO_NOT_TRACK=1`; algunas llamadas a `status` y las ejecuciones de `db:stop` y `db:start` de la tarea 1.8 quizá no.
- Los puertos locales 54321 y 54322 se publican en todas las interfaces.

## Segunda parte (tareas 1.9 a 1.17)

### Corrección de la disponibilidad

Un lado que no responde conserva el mensaje de la Decisión 8 del diseño. Un rechazo nombra la variable: `SUPABASE_DB_URL` con el código (clase 28, 3D000) o `SUPABASE_PUBLISHABLE_KEY`.

El gateway local responde 200 en `/rest/v1/` y `/auth/v1/settings` con una clave errónea o sin clave, así que la clave se verifica contra `/storage/v1/bucket` (400 para una clave desconocida). La prueba de la primera parte "tiene una API que acepta la clave publicable" usaba el endpoint de configuración y no demostraba nada; ahora usa Storage.

### TDD Cycle Evidence (segunda parte)

| Tarea | Archivo de prueba | RED | GREEN | Triangulación y notas |
|-------|-------------------|-----|-------|-----------------------|
| Corrección: rechazos | `tests/scripts/env.test.ts` | 6 fallaron de 40 | 40/40 | 401, 403, tres códigos SQLSTATE, ambos rechazados, arrancando, un lado caído |
| Corrección: clave errónea en el gateway local | mismo | 4 fallaron de 42 | 42/42 | Entorno real: nombre de base, contraseña y clave erróneos, cada uno nombrado |
| 1.9 tablas | `tests/db/schema.test.ts` | 57 fallaron, faltaban las relaciones | | |
| 1.9 restricciones | mismo | Tablas desnudas: 39 fallaron, 18 pasaron | 57/57 | Guardas: id de variante estable, orden almacenado |
| 1.10 publicación | mismo | 9 fallaron | 70/70 | Verificación diferida demostrada con una transacción de dos sentencias |
| 1.11 categorías principales | mismo | 1 falló | 71/71 | Un solo caso |
| 1.12 a 1.14 acceso | `tests/db/access.test.ts` | Estado permisivo (permisos por defecto, sin RLS): 31 fallaron de 108 con 1.15. Estado bloqueado: 9 fallaron de 31. Políticas `using (true)`: 6 fallaron de 31 | 112/112 | Guardas: el helper no se puede llamar a través de la API |
| 1.15 guarda | `tests/db/schema.test.ts` | 5 fallaron en el estado permisivo | 112/112 | También cubre secuencias y funciones |
| 1.16 documentación | ninguno | Omitido: documentación | n/a | |

Ningún paso de refactorización cambió código después de GREEN.

### V1 a V3

- **V1**: aprobada. `price_centavos` llega como número JSON, exacto en 9007199254740991. No hace falta conversión.
- **V2**: aprobada, sin alternativa. El helper pertenece a `postgres`, igual que las tablas (RLS no forzada), así que la elude. RPC da PGRST202 (public) y PGRST106 (private). Las políticas funcionan sin permiso sobre `is_active`.
- **V3**: la clave publicable corresponde a `anon`; también una solicitud sin clave. La clave secreta corresponde a `service_role`, que no tiene privilegios sobre las tablas del catálogo. Límite de filas 1000 (`api.max_rows`), observado: se devolvieron 1000 de 1004 filas.

### Qué puede leer anon

- `categories`: id, slug, name, position (todas las filas).
- `products`: id, slug, name, description, category_id, option_names, position, origin (publicados con una variante activa).
- `variants`: id, product_id, option_values, price_centavos, in_stock, position (activas, de un producto visible).
- Fuera de `public`, valores por defecto de la plataforma: la descripción raíz REST de esas tres tablas; las opciones de configuración de auth; las tablas `storage.*` están concedidas pero tienen RLS y ninguna política (la lista de buckets está vacía); `extensions.pg_stat_statements*` y `supabase_functions.*` tienen permisos, pero la API no expone sus esquemas. GraphQL no está habilitado.

### Work Unit Evidence (segunda parte)

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm run test:db`: 112 pasaron (3 archivos) |
| Arnés de ejecución | `db:reset` desde la migración y luego solicitudes a la API con la clave publicable |
| Límite de reversión | `supabase/migrations/*_base.sql`, `tests/db/{schema,access}.test.ts`, `tests/db/support.ts`, el cambio de disponibilidad en `env.ts` y sus pruebas, el contexto de README y configuración; luego `npm run db:reset` |

### Compuerta

Con el entorno del proyecto detenido: `npm ci` salida 0 y lockfile sin cambios (Docker siguió encendido), lint, typecheck, `npm test` 146/146 y compilación pasan, `test:db` falla con el mensaje de "no está en ejecución". En ejecución, después de `db:reset`: lint, typecheck, `npm test` 146/146, `test:db` 112/112, compilación, `test:e2e` 55/55. El sitio todavía se sirve desde memoria.

### Tamaño

Unas 1.260 líneas propias cambiadas (la estimación de toda la porción era 380): las pruebas son unas 960, la migración 179. División posible: la corrección de disponibilidad sola (unas 170) y luego el esquema y las reglas de acceso. Dividir más esas dos requiere la migración en dos archivos.

- Las tablas nuevas de `public` reciben permisos por defecto para los roles de la API; la guarda estructural detecta un revoke faltante.
- Las categorías principales tienen posiciones 0, 1, 2; el escritor de la porción 2a debe usar las mismas.

## Porción 2a (tareas 2.1 a 2.14)

Red de seguridad antes de los cambios: `npm test` 146/146, `npm run test:db` 112/112.

### TDD Cycle Evidence

| Tarea | Archivo de prueba | RED | GREEN | Triangulación y notas |
|-------|-------------------|-----|-------|-----------------------|
| 2.1, 2.2 configuración | `tests/adapters/supabase/config.test.ts` | Módulo faltante | 5/5 | Cada variable faltante, ambas, clave secreta |
| 2.3 cliente | `tests/adapters/supabase/client.test.ts` | Módulo faltante; luego 4 llamadas fetch en vez de 1 ante un tiempo agotado | 3/3 | Base de datos y Storage; `db.retry: false` |
| 2.4 a 2.6 adaptador | `tests/adapters/supabase/catalog.test.ts` | Módulo faltante | 15/15 en la carpeta | Errores de API en las tres lecturas; fila mal formada en la lista y por slug |
| 2.7 origin, UUID | `tests/adapters/in-memory/sample-catalog.test.ts` | `expected undefined to be 'sample'` | `npm test` 162/162 | `test:e2e` 55/55 |
| 2.8 contrato | `tests/db/catalog.test.ts` | Faltaba `scripts/catalog/store` | 24/24 | Ninguna aserción cambiada |
| 2.9, 2.10 guarda, escritor | mismo | El mismo módulo faltante (primera prueba de la unidad) | 24/24 | Mutación: sin la guarda, fallan 3 pruebas |
| 2.11, 2.12 seed, CLI | mismo | 7 fallaron (`seedCatalog is not a function`, módulo de la CLI no encontrado) | 31/31 | Mutación: eliminación sin filtro, fallan 2; sin transacción, fallan 2 |
| 2.13 documentación | ninguno | Omitido: documentación | n/a | |

Ningún paso de refactorización cambió código después de GREEN.

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm run test:db -- tests/db/catalog.test.ts`: 31 pasaron |
| Arnés de ejecución | `npm run db:reset`, `npm run db:seed`: 6 productos `sample` publicados y 1 borrador, tres categorías principales `store`, sin filas demo, la guarda pasa |
| Límite de reversión | `src/adapters/supabase/`, `scripts/catalog/{store,cli}.ts`, `db:seed`, `tests/adapters/supabase/`, `tests/db/{catalog.test,global-setup,support}.ts`, `origin` e ids UUID con las actualizaciones de sus pruebas, el contexto de README y configuración; luego `npm run db:reset` |

### Compuerta

Entorno en ejecución: lint, typecheck, `npm test` 162/162, `test:db` 143/143, compilación, `test:e2e` 55/55 (un worker). El sitio todavía se sirve desde memoria. El entorno quedó en ejecución con el catálogo ficticio.

### V4 (parte de fetch): aprobada

El `fetch` propio alcanza las llamadas de base de datos y de Storage. La librería reintenta por defecto las lecturas fallidas (3 intentos más), y un tiempo de espera agotado de `fetch` cuenta como reintentable, así que `db.retry` es `false`.

### Desviaciones

- La guarda también se detiene ante una categoría `store` que no sea una de las tres categorías principales tal como se insertaron (agregada o cambiada a mano). La Decisión 7 del diseño ignora las categorías principales; sin esto, el vaciado destruiría una fila así.
- `CatalogSeed.origin` es obligatorio, así que el seed del contrato y otros dos seeds de prueba ganaron una línea de datos. La tarea 2.8 dice que el contrato es de solo lectura; no cambió ninguna aserción.
- `db:seed` también elimina las categorías `sample` sin uso que dejó una ejecución de pruebas interrumpida.

### Notas para tareas posteriores

- `db:seed` todavía no se niega mientras existan productos demo (tarea 9.2).
- `db:reset` sigue siendo el comando simple de la CLI; no deja productos de muestra hasta `db:seed` (porción 2b).
- Después de ejecutar el contrato, las filas de categorías principales las escribió el escritor, así que la prueba de esquema que compara la migración con el catálogo de muestra demuestra la migración solo sobre una base de datos recién reiniciada (ejecutada ahí: 77/77).
- `listProducts` no está paginado; la API devuelve como máximo 1000 filas.

## Porción 2b (tareas 3.1 a 3.9)

Red de seguridad antes de los cambios: lint, typecheck, `npm test` 162/162, `test:db` 143/143, `test:e2e` 55/55.

### TDD Cycle Evidence

| Tarea | Archivo de prueba | RED | GREEN | Triangulación y notas |
|-------|-------------------|-----|-------|-----------------------|
| 3.1 decisión de reinicio | `tests/scripts/guarda-reinicio.test.ts` | Módulo `scripts/catalog/reset` faltante | 23/23 | Las ocho celdas de la tabla, argumentos, solo local, otra base de datos, espera |
| 3.2 reinicio protegido | `tests/db/reinicio.test.ts` | 1 de 5 falló: faltaba `estadoDelCatalogo` | 5/5; `catalog.test.ts` 31/31 | El resto son guardas sobre la lectura real; el reinicio es un doble |
| 3.3 preparación e2e | `tests/db/preparacion-e2e.test.ts` | Módulo `tests/e2e/global-setup` faltante | 2/2; `test:e2e` 55/55 en memoria | Restauración y negativa sin borrar |
| 3.4 datos en vivo | `tests/e2e/datos-en-vivo.spec.ts` | 2 fallaron: precio viejo y 6 productos en vez de 5 | Con 3.6 | Precio y archivado |
| 3.5 falla | `tests/e2e/falla.spec.ts` | 8 fallaron: 200 en vez de 500; el 404 pasó (guarda) | Con 3.6 | Cuatro rutas por cada servidor defectuoso |
| 3.6 composición y error | los dos anteriores | (RED de 3.4 y 3.5) | `test:e2e` 66/66 | No hizo falta refactorizar |
| 3.8, 3.9 | ninguno | Omitido: verificación y documentación | n/a | |

Refactor aplicado en 3.2: `handEnteredNames` se extrajo de `assertOnlyDisposableData` (cubierto por `catalog.test.ts`) y `tests/db/global-setup.ts` pasó a usar `prepararPruebas`.

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm test -- tests/scripts/guarda-reinicio.test.ts` 23/23; `npm run test:e2e` 66/66 |
| Arnés de ejecución | `npm run db:reset` real: reinicia y carga el catálogo. Con un producto `store` a mano: se niega (salida 1) y el producto sigue; `npm run test:e2e` se detiene antes de borrar (salida 1, 8 productos intactos) |
| Límite de reversión | `scripts/catalog/{reset,pruebas,cli,store}.ts`, `package.json`, `playwright.config.ts`, `src/composition/catalog.ts`, `src/app/error.tsx`, las pruebas nuevas, `tests/db/global-setup.ts`, README y configuración |

### V5: límite sin JavaScript aceptado

**Decisión del usuario (2026-12-29):** se acepta que la página de error se vea en blanco sin JavaScript; la especificación lo registra. Además se agregó a `tests/e2e/falla.spec.ts` una prueba de que "Reintentar" recupera la página cuando vuelve la base de datos (pasó al primer intento: cubre un comportamiento ya implementado, sin RED).

Medido en la compilación de producción con un layout de catálogo async temporal (revertido) y repetido con el layout real.

| Caso | Estado | Con JavaScript | Sin JavaScript |
|------|--------|----------------|----------------|
| Base inalcanzable y configuración ausente: `/`, `/productos`, `/categorias/suplementos`, `/productos/botella` | 500 | "No pudimos cargar la página", el texto y "Reintentar" | Cuerpo en blanco |
| Producto o categoría desconocidos | 404 | Página "Página no encontrada" | Cuerpo en blanco (igual con la composición de `HEAD`) |

El HTML de estos casos es el documento `__next_error__` de Next.js, sin el texto: lo dibuja el cliente. Además, con JavaScript, el título queda vacío en los errores de categoría y de producto (falla `generateMetadata`). No se rediseñó nada.

### V6: aprobada

Una variable vacía no se reemplaza desde `.env.local` (el servidor 3102 informó que faltan ambas) y los tres servidores entran en memoria a la vez.

### Compuerta

lint, typecheck, `npm test` 185/185, `test:db` 150/150, compilación, `test:e2e` 66/66. Compilación con las cuatro variables vacías: salida 0 (Docker no se detuvo). `npm run dev` sirve el inicio en español. El entorno quedó en ejecución con el catálogo ficticio y sin servidores propios.

### Desviaciones

- La lógica del reinicio está en `scripts/catalog/reset.ts`, no en `cli.ts`, para poder probarla sin ejecutar la CLI; `scripts/catalog/pruebas.ts` comparte la preparación entre `test:db` y `test:e2e`.
- El reinicio también se niega si `SUPABASE_DB_URL` no es la base `postgres` del puerto 54322: mirar otra base podría dar por vacía la que la CLI va a borrar.
- La preparación e2e es el `globalSetup` de Playwright y los servidores se esperan por `port`, también el 3100, para que un entorno detenido muestre el mensaje.

### Tamaño

Unas 850 líneas propias cambiadas, sin contar estos artefactos (estimación: 330). Las pruebas son unas 440.

## Porción 3: Marca (tareas 4.1 a 4.7)

Red de seguridad antes de los cambios: `npm test` 185/185, `test:db` 150/150, `test:e2e` 67/67.

### TDD Cycle Evidence

| Tarea | Archivo de prueba | RED | GREEN | Triangulación y notas |
|-------|-------------------|-----|-------|-----------------------|
| 4.1 dominio | `tests/domain/catalog/product.test.ts` | 3 fallaron (`expected undefined to be null`) | `npm test` 189/189 | Con y sin marca |
| 4.2 contrato y adaptadores | contrato, adaptador Supabase, datos de muestra | En memoria: 2 del contrato; 2 de conversión de filas; 1 de datos de muestra. Supabase: los mismos 2 del contrato | En memoria 189/189; Supabase con 4.4 | Claves exactas con `marca`; ninguna aserción debilitada |
| 4.3 esquema y acceso | `tests/db/{schema,access}.test.ts` | `relation "public.marcas" does not exist`. Estado permisivo A (permisos por defecto, sin RLS): 11 fallaron. Estado B (política `using (true)`): 4 fallaron | `test:db` 171/171 | Borrador, archivado, todas inactivas y sin productos |
| 4.4 escritor, guarda, reinicio | `tests/db/{catalog,reinicio}.test.ts` | 22 fallaron en `test:db` por la tabla faltante | 171/171 | Mutaciones: sin marcas en la guarda fallan 3; el seed que modifica la marca reutilizada, 1; borrado sin filtro de uso, 1 |
| 4.5 tarjeta y detalle | `tests/e2e/{listing,product}.spec.ts` | 2 fallaron (con marca) | 70/70 | El caso sin marca del detalle es una guarda: falla si se dibuja siempre la etiqueta |
| 4.6 documentación | ninguno | Omitido: documentación | n/a | |

Refactor: el marcado de la marca quedó en un solo componente, `src/app/_components/marca.tsx`.

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm run test:db`: 171 pasaron |
| Arnés de ejecución | Marca `store` sin productos insertada a mano y comprobada: `db:reset` y `test:db` se niegan (salida 1) y la marca sigue igual; `db:seed` la conserva |
| Límite de reversión | La migración `*_marcas.sql`, `marca.tsx`, los cambios de dominio, adaptadores, `store.ts`, interfaz, pruebas, README y configuración; luego `npm run db:reset` |

### Compuerta

`db:reset` (aplica las dos migraciones), `db:seed`, lint, typecheck, `npm test` 189/189, `test:db` 171/171, compilación y `test:e2e` 70/70. El entorno quedó en ejecución con el catálogo ficticio.

### Desviaciones

- Restricción adicional `marcas_nombre_no_vacio`: un nombre en blanco mostraría una etiqueta vacía.
- La guarda lee `marcas` solo si la tabla existe, para que `db:reset` funcione sobre una base anterior a esta migración.
- La marca se anuncia como "Marca: <nombre>" a los lectores de pantalla; en pantalla se ve solo el nombre.

### Notas

- La migración es `20261229160000_marcas.sql`: debe ordenar después de la base (`20261229151113`). Con una marca de tiempo anterior, `db:reset` falló y se corrigió el nombre.
- El adaptador en memoria no unifica mayúsculas entre marcas de distintos registros; la base sí.

### Tamaño

557 líneas propias cambiadas (estimación: 180), sin contar estos artefactos; la mayoría son pruebas. `size:exception` aceptada (`exception-ok`).

## Porción 4: Subcategorías (tareas 5.1 a 5.10)

**5.1**: valor por defecto aplicado, un solo nivel (Indumentaria > Mujer, Hombre). Confirmado por el usuario el 2026-12-29, después de implementada la porción (`a82580b`).

Red de seguridad antes de los cambios: `npm test` 189/189, `test:db` 171/171, `test:e2e` 70/70.

### TDD Cycle Evidence

| Tarea | Archivo de prueba | RED | GREEN | Triangulación y notas |
|-------|-------------------|-----|-------|-----------------------|
| 5.1 | ninguno | Omitido: decisión | n/a | |
| 5.2 esquema | `tests/db/schema.test.ts` | 12 fallaron, faltaban `padre_id` y las restricciones nuevas | Con 5.3 | Segundo nivel, otra categoría, sin categoría, slug entre hermanas y entre categorías |
| 5.3 migración, V7 | `tests/db/{schema,access}.test.ts` | (RED de 5.2) | 134/134 | Estado permisivo sobre `categories`: 8 negativas fallaron |
| 5.4 contrato y dominio | contrato, dominio, adaptadores, escritor, reinicio | 15 fallaron en `npm test`, 29 en `test:db` | Con 5.5 | El helper `slugs()` ya no pasa filtro sin slug |
| 5.5 adaptadores y escritor | los de 5.4 | (RED de 5.4); luego 1 y 1 fallaron | `npm test` 199/199, `test:db` 202/202 | Guardas: subcategoría store vacía, reinicio, vaciado con producto store |
| 5.6 navegador | `tests/e2e/{categories,product}.spec.ts` | 5 fallaron | Con 5.7 | Guardas: los cuatro 404 y el producto sin subcategoría |
| 5.7 página y navegación | los de 5.6 | (RED de 5.6) | `test:e2e` 81/81 | No hizo falta refactorizar |
| 5.8 datos en vivo | `tests/e2e/datos-en-vivo.spec.ts` | 1 falló: sin navegación de subcategorías | Con 5.7 | Marca, subcategoría, opción y valor nuevos |
| 5.9 documentación | ninguno | Omitido: documentación | n/a | |

Las pruebas detectaron dos defectos antes del cierre: la limpieza de categorías sobrantes de `db:seed` también alcanzaba a las subcategorías (solo la clave foránea impedía el borrado), y el adaptador en memoria no rechazaba una subcategoría desconocida en un producto oculto.

### V7: aprobada, sin alternativas

La columna generada `es_principal` sirve como destino de clave foránea y la incrustación mediante `products_categoria_principal` y `products_subcategoria` funciona. No hizo falta trigger ni unir categorías por nombre.

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm run test:e2e`: 81 pasaron; `npm run test:db`: 202 pasaron |
| Arnés de ejecución | Subcategoría `store` vacía insertada y comprobada: `db:reset`, `test:db` y Playwright se niegan y la fila sigue igual; `db:seed` la conserva. `db reset --version 20261229160000` y luego `npm run db:reset`: reinicia desde una base anterior. Capturas a 375 px y 1280 px sin desplazamiento horizontal |
| Límite de reversión | La migración `*_subcategorias.sql`, la ruta `[subcategoria]`, navegación y detalle, los cambios de dominio, adaptadores, `store.ts`, datos de muestra, pruebas, README y configuración; luego `npm run db:reset` |

### Compuerta

`db:reset` (aplica las tres migraciones y carga), lint, typecheck, `npm test` 199/199, `test:db` 202/202, compilación y `test:e2e` 81/81. El entorno quedó en ejecución con el catálogo ficticio y sin servidores propios.

### Desviaciones

- La restricción única entre hermanas conserva el nombre `categories_slug_key`, así la prueba existente no cambia.
- La prueba "rechaza una categoría que no existe" espera ahora `products_categoria_principal`, que reemplaza a `products_category`.
- Pruebas existentes ampliadas por la forma nueva (`subcategorias`, `subcategoria`, `slugSubcategoria`) y consultas limitadas a `padre_id is null`; las aserciones no se debilitaron.
- La navegación de subcategorías es un segundo `nav`, "Secciones de <Categoría>"; en una subcategoría la categoría superior usa `aria-current="true"` y la subcategoría `"page"`.
- El escritor falla si un producto pide una subcategoría que no existe.

### Tamaño

Unas 1.250 líneas propias cambiadas (estimación: 350), sin contar estos artefactos: código y migración unas 415, pruebas unas 810, documentación 28. `size:exception` aceptada (`exception-ok`).

## Porción 5a: imágenes privadas (tareas 6.1 a 6.8)

Red de seguridad antes de los cambios: `npm run test:db` 202/202 y `npm test` 199/199. La primera corrida de `npm test` (en frío, 71 s) dio 1 falla de 199; las siguientes pasaron todas y no se identificó la prueba.

### V8 (tarea 6.1): aprobada, sin alternativas

Sondeo temporal (script y ruta, eliminados) antes de escribir código.

| Ítem | Observado |
|------|-----------|
| Bucket creado con SQL como `postgres` | Sí; la migración real se aplicó con `db:reset` |
| Descarga privada con la clave publicable bajo RLS | La imagen visible se descarga; la oculta y la inexistente dan HTTP 400 con `statusCode` "404", `Object not found`. La URL pública da 400 y la lista de buckets está vacía |
| Bucket inexistente | También `statusCode` "404", con `Bucket not found` |
| URL firmada con la clave publicable | Se crea para la visible (abre sin clave, con el vencimiento pedido); no para la oculta |
| Escrituras con la clave publicable | Subir y reemplazar: 403; borrar: responde que no borró nada |
| Límites del bucket | SVG: 415; más de 5 MB: 413 |
| `db reset` y los archivos | **No los borra**: desaparecen las filas y los archivos quedan huérfanos en el volumen |
| Optimizador sobre una ruta relativa | 200 `image/png` en la aplicación compilada; el 404 de la fuente se propaga; `Cache-Control: max-age=14400` |

### TDD Cycle Evidence

| Tarea | Archivo de prueba | Capa | RED | GREEN | Triangulación y notas | Refactor |
|-------|-------------------|------|-----|-------|-----------------------|----------|
| 6.1 | ninguno | Sondeo | Omitido: compuerta de verificación | Tabla V8 | Omitido | n/a |
| 6.2 dominio, contrato, adaptadores | dominio, contrato, `tests/adapters/supabase/catalog.test.ts` | Unitaria | 7 fallaron | 202/202 | Con imágenes, lista vacía, orden, solo campos públicos | No hizo falta |
| 6.3 esquema, registros, archivos | `tests/db/{imagenes,schema,access}.test.ts` | Base de datos | 37 fallaron (faltaban tabla y bucket). Estado permisivo (permisos por defecto, sin RLS ni checks, bucket público, Storage abierto a `anon`): 33 fallaron | Con 6.4 | Borrador, archivado, todas inactivas y archivo sin registro | n/a |
| 6.4 migración y escritor | los de 6.3 y el contrato | Base de datos | (RED de 6.3) | `test:db` 239/239 | El contrato pasa en ambas fuentes | No hizo falta |
| 6.5 ruta | `tests/e2e/imagenes.spec.ts` | Navegador | 4 fallaron (200, optimizador y los dos 500) | Con 6.6 | Los 404 pasaron sin la ruta: son guardas | n/a |
| 6.6 almacén y ruta | `tests/adapters/supabase/almacen-imagenes.test.ts` | Unitaria y navegador | Módulo faltante | 6/6; e2e 11/11 | Visible, oculta, bucket ausente, 403, 500 y sin conexión | El cliente compartido quedó en `obtenerCliente` |
| 6.7 documentación | ninguno | | Omitido: documentación | n/a | | |

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm run test:db`: 239 pasaron (incluye `imagenes.test.ts`) |
| Arnés de ejecución | Aplicación compilada: `/imagenes/...` 200 para la visible, 404 para la oculta y la inexistente, 500 sin Storage o sin configuración (`test:e2e`) |
| Límite de reversión | La migración `*_imagenes.sql`, `almacen-imagenes.ts`, la ruta `imagenes/[...ruta]`, las pruebas nuevas y los cambios de dominio, adaptadores, composición, `store.ts`, pruebas, README y configuración; luego `npm run db:reset` |

### Compuerta

lint, typecheck, `npm test` 208/208, `test:db` 239/239, `test:e2e` 92/92 y compilación, todos con salida 0. El entorno quedó en ejecución con el catálogo ficticio y sin servidores propios.

### Desviaciones

- Restricción adicional `imagenes_producto_texto_no_vacio`: un texto en blanco dejaría el texto alternativo incompleto.
- El adaptador reconoce "no encontrada" por el mensaje `Object not found`, porque un bucket ausente también informa 404 y debe ser un 500.

### Notas para la porción 5b

- El catálogo de muestra no tiene imágenes todavía (`imagenes: []`); las páginas no las muestran.
- El escritor guarda solo los registros; no sube ni borra archivos. Como `db reset` deja archivos huérfanos, falta verificar la subida del seed sobre un nombre ya usado antes de un reinicio (7.2).

### Tamaño

Unas 830 líneas propias cambiadas (estimación: 300), sin contar estos artefactos: código y migración unas 180, pruebas unas 620, documentación 30. `size:exception` aceptada (una función completa).

## Porción 5b: galería de imágenes (tareas 7.1 a 7.8)

Red de seguridad antes de los cambios: `npm test` 208/208, `test:db` 239/239, `test:e2e` 92/92.

### TDD Cycle Evidence

| Tarea | Archivo de prueba | Capa | RED | GREEN | Triangulación y notas | Refactor |
|-------|-------------------|------|-----|-------|-----------------------|----------|
| 7.1 | `tests/db/imagenes.test.ts` | Base de datos | 3 fallaron (carpeta inexistente, catálogo sin rutas) | Con 7.2 | Nombres, correspondencia exacta y doble seed tras borrar los archivos | n/a |
| 7.2 datos, subida | `tests/adapters/in-memory/sample-catalog.test.ts` y el anterior | Unitaria y base de datos | 2 fallaron | `npm test` 210/210, `test:db` 242/242 | Remera 3, botella 1, el resto ninguna | No hizo falta |
| 7.2 cuerpos sin leer | `tests/scripts/env.test.ts` | Unitaria | `expected [ false, false ] to deeply equal [ true, true ]`; además, 2 pruebas de seed superaban 5 s | 43/43, `test:db` 242/242 | REST y Storage | No hizo falta |
| 7.3, 7.4 navegador | `tests/e2e/galeria.spec.ts`, `listing.spec.ts`, `product.spec.ts` | Navegador | 17 fallaron; "sin imágenes muestra el marcador" pasó (guarda) | Con 7.5 | Cinco valores de `imagen` no válidos, sin JavaScript, historial | n/a |
| 7.5 ayudas | `tests/app/href-producto.test.ts` | Unitaria | Módulo faltante | `npm test` 226/226, `test:e2e` 107/107 | 4 enlaces, 2 posiciones válidas, 9 no válidas | Estilos de enlaces elegibles en `chip.ts` |
| 7.4 texto visible | `tests/e2e/galeria.spec.ts` | Navegador | `Received: "rgba(0, 0, 0, 0)"` | `test:e2e` 107/107 | Encontrado en las capturas de 7.6 | No hizo falta |
| 7.6, 7.7 | ninguno | | Omitido: verificación y documentación | n/a | | |

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm run test:e2e`: 107 pasaron (incluye `galeria.spec.ts`) |
| Arnés de ejecución | `npm run db:reset` (con archivos huérfanos en el volumen) seguido de `db:seed`: vuelve a subir los mismos nombres. Aplicación compilada en el puerto 3200 a 360 px y 1280 px: sin desplazamiento horizontal, controles de 56x48, galería por teclado |
| Límite de reversión | `scripts/catalog/{imagenes.ts,imagenes-muestra/}`, `galeria-producto.tsx`, `href-producto.ts`, `chip.ts`, los cambios de tarjeta, detalle, selector, página, datos de muestra, `cli.ts`, `pruebas.ts`, `env.ts`, sus pruebas, README y configuración; luego `npm run db:reset` |

### Compuerta

lint, typecheck, `npm test` 226/226, `test:db` 242/242, `test:e2e` 107/107 y compilación, todos con salida 0. El entorno quedó en ejecución con el catálogo ficticio y sin servidores propios. Las capturas quedaron fuera del repositorio.

Durante la porción, una corrida de `npm test` dio 1 falla de 226 por tiempo de espera (30 s) en `domain-boundary.test.ts`; las siguientes pasaron. La falla sin identificar de 5a pudo ser la misma.

### Desviaciones

- `scripts/catalog/env.ts` descarta el cuerpo de las respuestas de la verificación de disponibilidad: sin eso, el comando tardaba unos 5 s en terminar.
- `db:seed` sube los archivos después de la transacción, no antes: si el seed se niega, no guarda nada. Si falla la subida, se repite el comando.
- La preparación de `test:db` y `test:e2e` también sube las imágenes, después de la guarda.
- La imagen almacenada fija `color: inherit`: `next/image` deja transparente el texto alternativo cuando el archivo falta antes de la hidratación.
- Archivo adicional `chip.ts`, para compartir el aspecto de los enlaces elegibles.
- En `product.spec.ts`, la prueba de 360 px espera 9 enlaces en vez de 6 (tres controles de imagen).

### Tamaño

658 líneas propias cambiadas (estimación: 230), sin contar estos artefactos ni las cuatro imágenes PNG. `size:exception` aceptada (una función completa).

## Porción 6a: archivo demo y validación (tareas 8.1 a 8.6)

La porción 5b quedó confirmada en `22e982a`. Red de seguridad antes de los cambios: `npm test` 226/226.

### TDD Cycle Evidence

| Tarea | Archivo de prueba | Capa | RED | GREEN | Triangulación y notas | Refactor |
|-------|-------------------|------|-----|-------|-----------------------|----------|
| 8.1 | ninguno | Configuración | `git check-ignore demo/catalogo.json` salida 1 antes del cambio | Salida 0 (`.gitignore:32:/demo/`) | Omitido: estructural | n/a |
| 8.2, 8.3 | `tests/scripts/archivo-demo.test.ts` | Unitaria | Módulo `scripts/catalog/archivo-demo` faltante | 61/61 | Forma, reglas, afirmaciones prohibidas (9) y su contraejemplo, fotos y nombres. En GREEN se cambió el motivo esperado "int" por "entero" en dos casos | No hizo falta |
| 8.4 | el mismo | Unitaria | 2 fallaron: `ENOENT ... ejemplo-demo` | 63/63 | Valida una copia en carpeta temporal | No hizo falta |
| 8.5 | ninguno | | Omitido: documentación | n/a | | |

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm test -- tests/scripts/archivo-demo.test.ts`: 63 pasaron |
| Arnés de ejecución | N/A: solo validación, todavía sin comando |
| Límite de reversión | `scripts/catalog/archivo-demo.ts`, `scripts/catalog/ejemplo-demo/`, `tests/scripts/archivo-demo.test.ts`, `zod` en `package.json` y lockfile, `/demo/` en `.gitignore` (conservarlo si existen archivos locales), README y configuración |

### Compuerta

lint, typecheck, `npm test` 289/289, `test:db` 242/242, `test:e2e` 107/107 y compilación, todos con salida 0. No se creó nada en `demo/`.

### Interfaz para la porción 6b

`leerArchivoDemo(ruta)` devuelve `{ catalogo, fotos }`: un `CatalogSeed` de origen `demo` (solo las subcategorías del archivo) y el mapa de cada ruta `demo/<sha256>.<ext>` a su archivo local. Lanza `ErrorArchivoDemo` con `problemas` (`ubicacion`, `motivo`). Los ids de variante ya se derivan del origen, el slug y los valores; los ids de producto quedan para la carga (9.4).

### Desviaciones

- Se admite la extensión `.jpeg` además de `.jpg`; ambas se guardan como `jpg`.
- Se rechazan también las claves de texto en blanco y los nombres de opción repetidos.
- La lista de afirmaciones prohibidas busca solo en las descripciones, como indica el diseño; no en los nombres.

### Tamaño

Unas 910 líneas propias cambiadas (estimación: 290), sin contar estos artefactos, el lockfile ni el PNG: código y ejemplo unas 465, pruebas 408, documentación y configuración unas 35. `size:exception` aceptada (una función completa).

## Porción 6b: carga, eliminación y aviso (tareas 9.1 a 9.11)

La porción 6a quedó confirmada en `7a1497e` (el mensaje dice galería por error) y `b099052` (`zod` y `.gitignore`). Red de seguridad antes de los cambios: `npm test` 289/289, `test:db` 242/242.

### TDD Cycle Evidence

| Tarea | Archivo de prueba | Capa | RED | GREEN | Triangulación y notas | Refactor |
|-------|-------------------|------|-----|-------|-----------------------|----------|
| 9.1 | `tests/db/demo.test.ts` | Base de datos | 8 fallaron (la CLI solo conocía `seed` y `reset`) | 8/8 | Carga y eliminación, destino no local, entorno detenido, tres archivos no válidos, ejemplo como visitante | n/a |
| 9.2 | el mismo | Base de datos | 4 fallaron; "la preparación no carga demo" pasó (guarda) | 13/13 | Ids estables, archivo editado, muestra reemplazada, seed rechazado | `borrarPorOrigen` compartido por seed, carga y eliminación |
| 9.3 | el mismo | Base de datos | 3 fallaron (avisos, conflicto de slug, reversión de subidas). La primera corrida tenía un error en un ayudante de la prueba, corregido antes de este RED | Con 9.4 | Las pruebas de marca demo usada por la tienda y de eliminación pasaron: son guardas de `borrarPorOrigen` | n/a |
| 9.4 | los de 9.1 a 9.3 | Base de datos | (RED de 9.1 a 9.3) | 20/20; `test:db` 262/262 | La reversión se fuerza con una restricción temporal | No hizo falta |
| 9.5 | contrato, `tests/adapters/supabase/catalog.test.ts` | Unitaria y base de datos | 4 fallaron en `npm test` y 3 del contrato en Supabase (`esDemo is not a function`) | `npm test` 293/293, `test:db` 265/265 | Muestra, demo visible, demo oculta, error de la API | No hizo falta |
| 9.6 | `tests/e2e/aviso-demo.spec.ts` | Navegador | 1 falló: sin aviso de demostración tras cargar | Con 9.7 | Muestra, demo en cuatro páginas, muestra tras eliminar | n/a |
| 9.7 | el mismo | Navegador | (RED de 9.6) | `test:e2e` 108/108 | | No hizo falta |
| 9.8 a 9.11 | ninguno | | Omitido: verificación y documentación | n/a | | |

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm run test:db -- tests/db/demo.test.ts`: 20 pasaron |
| Arnés de ejecución | `db:reset`, `demo:load` del ejemplo, sitio compilado en el puerto 3200 (aviso de demostración en listado, categorías, subcategoría y productos; imagen 200), `demo:remove`, `db:seed` (aviso de muestra). También: carga, `db:reset` y nueva carga sobre archivos huérfanos: la imagen responde 200 |
| Límite de reversión | `scripts/catalog/demo.ts`, `tests/db/demo.test.ts`, `tests/e2e/aviso-demo.spec.ts`, los cambios de `cli.ts`, `store.ts`, `imagenes.ts`, `archivo-demo.ts`, `package.json`, dominio, adaptadores, layout, pruebas, README y configuración. Ejecutar `demo:remove` antes de revertir |

### 9.8: independencia de las pruebas

| Comando | Sin `demo/catalogo.json` | Con un archivo no válido |
|---------|--------------------------|--------------------------|
| `npm test` | 293/293 | 293/293 |
| `npm run test:db` | 265/265 | 265/265 |
| `npm run test:e2e` | 108/108 | 108/108 |

No existía ningún archivo demo; el no válido y la carpeta se borraron después.

### Compuerta

lint, typecheck, `npm test` 293/293, `test:db` 265/265, `test:e2e` 108/108 y compilación, todos con salida 0. Con el entorno del proyecto detenido (Docker encendido): `npm ci` salida 0 y lockfile sin cambios, lint, typecheck, `npm test` 293/293 y compilación con las cuatro variables vacías, salida 0; `test:db` falla indicando las variables faltantes. El entorno quedó en ejecución con el catálogo ficticio, sin demo y sin servidores propios.

### Desviaciones

- La orquestación de la carga y la eliminación está en `scripts/catalog/demo.ts`, fuera de `cli.ts`, como `reset.ts`.
- Las advertencias de marca y subcategoría aparecen solo cuando lo guardado difiere del archivo.
- El conflicto de slug con la tienda se verifica antes de subir fotos, no dentro de la transacción (hay un solo escritor).
- Los casos de demo del contrato borran sus filas; el ejecutor de base de datos elimina filas demo antes de vaciar.

### Sin cobertura automática

- El fallo del borrado de fotos sin uso posterior a la confirmación (paso 6 de la carga).
- Si falla la carga y además falla la limpieza de las fotos nuevas, se informa el error de la limpieza y no el original; la siguiente carga o eliminación borra los archivos sin uso.

### Tamaño

1.060 líneas propias cambiadas (estimación: 330), sin contar estos artefactos: 340 agregadas y 50 eliminadas en archivos existentes, y 670 en archivos nuevos; las pruebas son la mayoría. `size:exception` aceptada (una función completa).

## Fase 10: contenido demo local (tareas 10.1 a 10.5)

Sin código: no se modificaron la aplicación, las pruebas ni el README, así que el ciclo TDD no aplica. Los datos reales quedan solo en `demo/` (ignorado por git), en la base de datos y el Storage locales y en las cachés ignoradas.

| Tarea | Observado |
|-------|-----------|
| 10.1 | El archivo de origen está en `demo/` |
| 10.2 | `git status` no lista nada de `demo/`; `git check-ignore` confirma la regla. El contenido entró en el formato actual sin cambiarlo |
| 10.3 | Fotos extraídas con calidad suficiente: 87 para 56 de 56 productos |
| 10.4 | 56 productos y 123 variantes. Los precios del archivo cuadran con los del origen (una agrupación de entradas iguales en una opción). Nombres, opciones y descripciones revisados a mano; las dudas se entregaron al usuario |
| 10.5 | `npm run demo:load -- demo/catalogo.json`: salida 0 |

### Work Unit Evidence

| Evidencia | Valor |
|-----------|-------|
| Prueba enfocada | `npm run demo:load` valida el archivo completo antes de escribir: salida 0. No se ejecutaron `test:db` ni `test:e2e`, que eliminan o exigen quitar la demo |
| Arnés de ejecución | `npm run build` salida 0 y aplicación compilada en el puerto 3200: listado, categorías, subcategorías y 10 productos a 360 y 1280 px con aviso, sin imágenes rotas ni desplazamiento horizontal; las 56 páginas de producto responden 200 con el aviso. El inicio no muestra aviso (está fuera del layout del catálogo). El servidor propio se detuvo |
| Límite de reversión | `npm run demo:remove` y `npm run db:seed`; los archivos de `demo/` se conservan |

La demo quedó cargada. Antes de ejecutar pruebas: `demo:remove`, pruebas, `demo:load -- demo/catalogo.json`.
