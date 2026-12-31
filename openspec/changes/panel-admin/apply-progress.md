# Progreso de implementación: `panel-admin`

Modo: TDD estricto. Entrega: `exception-ok` (`size:exception`), commits directos en `desarrollo`, uno por unidad, a cargo del usuario.

## Estado

| Unidad | Tareas | Estado |
|---|---|---|
| U0a | 0.3, 0.4, 0.5, 0.6 | Completa; commit `a314fbb` |
| U0b | 0.8, 0.9, 0.10, 0.11, 0.12 | Completa; commit `72b1022` |
| U1a | 1.1, 1.2 | Completa; commit `52728f2`, migración aplicada en desarrollo |
| U1b | 1.4, 1.5, 1.6, 1.7, 1.8 | Completa; commit `8ab2377`, cuenta del dueño local creada |
| U2a | 2.1, 2.2, 2.3, 2.4 | Completa; commit `04a6c64` |
| U2b | 2.6, 2.7, 2.8 | Completa; commit `8071673` |
| U3a | 3.1, 3.2, 3.3, 3.4 | Completa; commit `661bfa4` (3.5 marcada) |
| U3b | 3.6, 3.7, 3.8, 3.9 | Completa; commit `74f3bfb`, migración aplicada en desarrollo (3.10 marcada) |
| U3c | 3.11, 3.12, 3.13 | Completa; commit `d7ddaa6`, migración aplicada en desarrollo (3.14 marcada) |
| U3d | 3.15, 3.16, 3.17, 3.18 | Completa; falta el commit del usuario (3.19) |
| U4a en adelante | 4.1 – 9.5 | Pendiente |

Tareas de [USER]: 0.1, 2.9 (commit `8071673`), 3.5 (commit `661bfa4`), 3.10 (commit `74f3bfb`) y 3.14 (commit `d7ddaa6`) marcadas; 0.2, 0.7 (commit `a314fbb` ya hecho), 0.13 (commit `72b1022` ya hecho), 1.3 (commit `52728f2` ya hecho), 1.9 (commit `8ab2377` ya hecho) y 2.5 (commit `04a6c64` ya hecho) sin marcar.

## U0a: generación del entorno

### Archivos

- `scripts/pruebas/entorno.ts` (nuevo): genera `.pruebas/`, inicia y detiene el segundo entorno.
- `tests/scripts/entorno-pruebas.test.ts` (nuevo): 26 pruebas, sin Docker.
- `package.json`: `pruebas:iniciar` y `pruebas:detener`.
- `.gitignore`: `/.pruebas/`.
- `README.md`: comandos y apartado del entorno de pruebas.
- `openspec/changes/panel-admin/design.md`: resultado de la verificación del corte 0.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 0.3 | N/A (comprobación en ejecución) | Ejecución | N/A | N/A | Verificado con los dos entornos | No aplica | No aplica |
| 0.4 | `tests/scripts/entorno-pruebas.test.ts` | Unitaria | N/A (nuevo) | Módulo inexistente | 26/26 | Varios casos de reemplazo y de generación | Sin cambios |
| 0.5 | mismo archivo | Unitaria y proceso | N/A (nuevo) | Módulo inexistente | 26/26 | Argumentos rechazados, códigos de salida, sin shell | Sin cambios |
| 0.6 | mismo archivo | Unitaria y ejecución | 298/299 antes de empezar | 1 fallo al exigir `--agent no` | 26/26 | Inicio y detención reales | `enPruebas` para los argumentos comunes |

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npx vitest run tests/scripts/entorno-pruebas.test.ts`: 26/26 |
| Ejecución real | `pruebas:iniciar` sale 0 (también repetido), con desarrollo en ejecución; API en 55321 y base en 55322; marca presente en pruebas y ausente en desarrollo; `migration up` aplicó una migración nueva; `pruebas:detener` quitó solo contenedores y volúmenes de `MoveFit-pruebas`; argumento desconocido sale 1 |
| Datos de desarrollo | 56 productos antes y después; volúmenes intactos; servidor del puerto 3000 responde 200 |
| Reversión | `scripts/pruebas/`, la prueba, las dos entradas de `package.json`, la de `.gitignore` y el apartado del README |

`npm run test:db` y `npm run test:e2e` no se ejecutaron: la unidad no toca base ni pantallas, y los comandos existentes no cambiaron.

### Verificación

- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `npm test`: 19 archivos, 325/325.
- `npm run build`: salida 0.
- Línea de base previa: 298/299; falló un caso de `tests/architecture` bajo carga, que aislado pasa 23/23 y pasó en la ejecución final.

### Desviaciones y decisiones

- `pruebas:detener` usa `--no-backup` (el diseño no lo fijaba).
- La salida normal de la CLI se descarta para no imprimir claves; se usa `--agent no` para conservar los errores.
- Líneas: unas 450 entre código, pruebas y configuración (estimadas 300); cubierto por `size:exception`.

### Notas para U0b

- `status --output-format json` devuelve claves planas en mayúsculas.
- La marca es `entorno_pruebas.marca`.

## U0b: las pruebas usan solo el entorno de pruebas

### Archivos

- Nuevos: `scripts/pruebas/ejecutar.ts`, `tests/scripts/ejecutar-pruebas.test.ts`, `tests/scripts/destino-pruebas.test.ts`.
- Controles: `scripts/catalog/env.ts` (`leerEntornoDePruebas`, `PUERTOS_DE_PRUEBAS`), `scripts/catalog/pruebas.ts`, `scripts/catalog/store.ts` (marca dentro de la transacción; se retiró `assertOnlyDisposableData`).
- `scripts/catalog/reset.ts` (puerto opcional para las pruebas), `scripts/pruebas/entorno.ts` (`sinVariablesSupabase`).
- `package.json`, `playwright.config.ts`, `vitest.db.config.mts`, `tests/db/{catalog,preparacion-e2e,reinicio}.test.ts`, `tests/db/{global-setup,support}.ts`, `tests/e2e/falla.spec.ts`, `tests/scripts/env.test.ts`, `README.md`, `tasks.md`.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 0.8 | `tests/scripts/ejecutar-pruebas.test.ts` | Unitaria y proceso | N/A (nuevo) | Módulo inexistente | `npm test` 360/360 | Argumentos, entorno detenido, destinos, códigos | `sinVariablesSupabase` compartida |
| 0.9 | `tests/scripts/{env,destino-pruebas}.test.ts`, `tests/db/catalog.test.ts` | Unitaria y base | 325/325 | 13 aserciones fallidas en las unitarias; las de base se escribieron después de GREEN | Unitarias 360/360; base 266/266 | Desarrollo, remoto, otros puertos, sin marca, con marca | Sin cambios |
| 0.10 | mismas | Unitaria | 325/325 | Las de 0.8 y 0.9 | 360/360 | Ídem | Sin cambios |
| 0.11 | `tests/db`, `tests/e2e` | Base y extremo a extremo | 325/325 | N/A: cableado y ajuste de pruebas | 266/266 y 156/156 | No aplica | Sin cambios |
| 0.12 | `tests/db/catalog.test.ts` | Base | 325/325 | N/A: retiro de código | 266/266 | La detección de datos a mano se sigue probando con `handEnteredNames` | Guarda anterior retirada |

Las pruebas de base de datos nuevas no tienen RED observado: antes de ejecutar algo que escriba, el destino y la marca tenían que estar implementados y probados. El RED de la marca se observó con una base falsa, sin conexión.

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npm run test:db`: 8 archivos, 266/266 |
| Ejecución real | Con el entorno detenido, `test:db` y `test:e2e` salen 1 con el mensaje; Vitest sin ejecutor se niega por falta de variables; marca presente solo en pruebas |
| Datos de desarrollo | 56 productos (todos demo) y la misma huella MD5 del catálogo y de `storage.objects` antes y después; el puerto 3000 responde 200 |
| Reversión | El commit completo; vuelve la guarda original |

### Verificación

- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `npm test`: 21 archivos, 360/360.
- `npm run test:db`: 266/266.
- `npm run test:e2e`: 156/156.
- `npm run build`: salida 0.

### Desviaciones y decisiones

- El control de destino no carga archivos de entorno: unas pruebas lanzadas sin el ejecutor no pueden caer en desarrollo.
- `replaceCatalog` ahora borra también las categorías principales y las vuelve a insertar, para deshacer las modificadas a mano.
- El ejecutor no admite argumentos para filtrar archivos (matriz de amenazas: argumentos fijos).
- El entorno de pruebas se detuvo al terminar (estaba detenido al empezar).
- Líneas: unas 940 (adiciones más eliminaciones, pruebas incluidas; estimadas 380); cubierto por `size:exception`.

## U1a: permisos del dueño en la base

### Archivos

- Nuevos: `supabase/migrations/20261230164228_administradores.sql`, `tests/db/autorizacion.test.ts`.
- `tests/db/support.ts` (`privilegios`, movida desde `schema.test.ts`), `tests/db/schema.test.ts`, `README.md`, `tasks.md`.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 1.1 | `tests/db/autorizacion.test.ts` | Base | 266/266 | 5 fallos y 66 omitidas porque faltaba `private.administradores` | 339/339 | Dueño, otra cuenta, público, dueño retirado, tablas y archivos | Privilegios compartidos en `support.ts` |
| 1.2 | mismas | Base | 266/266 | El de 1.1 | 339/339 | Ídem | Sin cambios en la migración |

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npm run test:db`: 9 archivos, 339/339 |
| Ejecución real | `pruebas:iniciar` aplicó la migración con `migration up` en el entorno de pruebas; dueño, otra cuenta y público por la API y Storage, incluida la subida con URL firmada |
| Datos de desarrollo | 56 productos, 170 variantes, misma huella del catálogo y de `storage.objects`, y las mismas 4 migraciones antes y después; puerto 3000 responde 200 |
| Reversión | Sin aplicar en desarrollo: quitar la migración y las pruebas. Ya aplicada: una migración inversa nueva |

### Verificación

- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `npm test`: 21 archivos, 360/360.
- `npm run test:db`: 339/339.
- `npm run test:e2e`: 156/156.
- `npm run build`: salida 0.

### Desviaciones y decisiones

- `authenticated` no tiene `origin` ni `origen`, tampoco para leer (D4: "No recibe origin").
- `products.slug` se puede insertar y no actualizar. Si el corte 3b debe completar el slug de un borrador existente que no lo tiene, su migración tiene que conceder `update (slug)`.
- En categorías y marcas solo se actualiza el nombre.
- Storage: el dueño solo sube `store/<64 hex>.<ext>`; no hay política de actualización.
- Cada migración que sume columnas o tablas debe conceder sus permisos y actualizar la lista `AUTHENTICATED` de `autorizacion.test.ts`.
- El entorno de pruebas se inició y se detuvo al terminar.
- Líneas: unas 840 (pruebas incluidas; estimadas 380); cubierto por `size:exception`.

### Para la tarea 1.3

`npx supabase migration list` (muestra pendiente solo `20261230164228`) y `npx supabase migration up`. No borra datos. `npm run db:reset` sí los borra: no usarlo.

## U1b: cuenta del dueño

### Archivos

- Nuevos: `scripts/catalog/cuenta.ts`, `tests/scripts/cuenta.test.ts`, `tests/db/cuenta.test.ts`.
- `scripts/catalog/cli.ts` (comando `cuenta`), `package.json` (`cuenta`), `supabase/config.jsonc` (`enable_signup: false`, `minimum_password_length: 12`), `README.md`, `design.md` (resultado de 1.4), `tasks.md`.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 1.4 | `tests/db/cuenta.test.ts` | Base | 339/339 | Comprobación cubierta por 1.6 | 348/348 con el registro cerrado | Sin el borrado explícito de sesiones también pasa: Auth ya las cierra | No aplica |
| 1.5 | `tests/scripts/cuenta.test.ts` | Unitaria y proceso | 360/360 | Módulo inexistente | 21/21 | Destinos, argumentos, largos, correos, terminal y tubería | Sin cambios |
| 1.6 | `tests/db/cuenta.test.ts` | Base | 339/339 | Módulo inexistente; después 2 fallos por registro abierto y mínimo de 6 | 348/348 | Alta, cuenta previa, recuperación, segundo correo, comando completo | Sin cambios |
| 1.7 | mismas | Unitaria y base | 360/360 y 339/339 | Los de 1.5 y 1.6 | 381/381 y 348/348 | Ídem | Sin cambios |
| 1.8 | N/A (documentación) | N/A | N/A | N/A | Revisión del texto | Omitida: solo documentación | No aplica |

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npx vitest run tests/scripts/cuenta.test.ts`: 21/21 |
| Ejecución real | `cli.ts cuenta` como proceso contra el entorno de pruebas, con la contraseña por la entrada: crea, deja ingresar y no la muestra; con 11 caracteres sale 1 sin crear nada. La escritura oculta en una terminal real no se probó a mano |
| Datos de desarrollo | 56 productos, 170 variantes, 0 cuentas, 5 migraciones, misma huella del catálogo y de `storage.objects` antes y después; puerto 3000 responde 200. No se reinició su stack |
| Reversión | `scripts/catalog/cuenta.ts`, sus dos pruebas, las entradas de `cli.ts` y `package.json`, las tres líneas de `config.jsonc` y el apartado del README |

### Verificación

- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `npm test`: 22 archivos, 381/381.
- `npm run test:db`: 10 archivos, 348/348.
- `npm run test:e2e`: 156/156.
- `npm run build`: salida 0.

### Desviaciones y decisiones

- El comando pide la contraseña dos veces (el diseño no lo fijaba).
- El texto de 1.9 se aclaró: detener e iniciar la base, sin `db:reset`.
- Un token de acceso ya emitido sigue valiendo en la base hasta una hora después de cambiar la contraseña. Tenerlo en cuenta en U2a.
- Los pasos del proyecto publicado del README no se comprobaron contra un proyecto alojado.
- El entorno de pruebas se detuvo al terminar.
- Líneas: unas 660 (pruebas incluidas; estimadas 300); cubierto por `size:exception`.

## U2a: sesión y barrera

### Archivos

- Nuevos: `src/adapters/supabase/sesion.ts`, `src/composition/panel.ts`, `src/composition/rutas-panel.ts`, `src/proxy.ts`, `tests/app/{proxy,abrir-panel}.test.ts`, `tests/app/sesion-falsa.ts`, `tests/db/sesion.test.ts`.
- `src/adapters/supabase/client.ts` (`fetchConLimite`), `src/composition/catalog.ts` (comentario), `vitest.config.mts` y `vitest.db.config.mts` (alias de `server-only`), `package.json` y `package-lock.json` (`@supabase/ssr` 0.12.7; `zod` pasa a `dependencies`), `design.md`, `tasks.md`.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 2.1 | N/A (dependencias) | N/A | 381/381 | N/A | La usan 2.2 y 2.3 | Omitida: solo dependencias | No aplica |
| 2.2 | `tests/app/proxy.test.ts` | Unitaria | N/A (nuevo) | Módulo inexistente | 15/15 | Matcher, GET, HEAD, ingreso, POST, sesión vigente y vencida, HTTP y HTTPS | Sin cambios |
| 2.3 | `tests/app/abrir-panel.test.ts` | Unitaria | N/A (nuevo) | Módulo inexistente | 11/11 | Sin sesión, otra cuenta, dueño retirado, cookie ilegible, base sin respuesta, atributos | Sin cambios |
| 2.4 | las dos anteriores y `tests/db/sesion.test.ts` | Unitaria y base | 381/381 y 348/348 | Los de 2.2 y 2.3 | 407/407 y 352/352 | Ídem | `fetchConLimite` compartido |

`tests/db/sesion.test.ts` (4 casos) se escribió después de GREEN, como comprobación contra el entorno real; no tiene RED observado.

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npx vitest run tests/app/proxy.test.ts tests/app/abrir-panel.test.ts`: 26/26 |
| Ejecución real | `abrirPanel` con cuentas reales del entorno de pruebas (4/4). `next start` en el puerto 3100: GET `/panel` y `/panel/productos` sin sesión dan 307 a `/panel/ingresar` con `private, no-store`; el POST no se redirige. El servidor de desarrollo del puerto 3000 tomó el proxy sin reiniciar |
| Datos de desarrollo | 56 productos, 170 variantes, 1 cuenta, 5 migraciones y las mismas huellas de productos, variantes, cuentas y `storage.objects` antes y después |
| Reversión | `src/proxy.ts`, `src/composition/{panel,rutas-panel}.ts`, `src/adapters/supabase/sesion.ts`, sus pruebas, el alias de Vitest y las dos líneas de `package.json` |

### Verificación

- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `npm test`: 24 archivos, 407/407.
- `npm run test:db`: 11 archivos, 352/352.
- `npm run test:e2e`: 156/156.
- `npm run build`: salida 0; lista `Proxy (Middleware)`.

### Desviaciones y decisiones

- `abrirPanel()` devuelve por ahora solo `{ usuarioId }`: no hay repositorios hasta U3b, que los suma a `Panel`.
- El proxy redirige también un HEAD sin sesión.
- `server-only` no está instalado: las pruebas usan el módulo vacío que trae Next.js.
- `getClaims()` puede verificar el token sin consultar a Auth: tras cambiar la contraseña, un token ya emitido sigue abriendo el panel hasta 1 hora. Quitar la fila de administrador lo corta en la siguiente operación.
- `/panel/ingresar` da 404 hasta U2b.
- El entorno de pruebas se detuvo al terminar.
- Líneas: unas 780 (pruebas incluidas, sin `package-lock.json`; estimadas 350); cubierto por `size:exception`.

## U2b: ingreso, salida y marco del panel

Referencia visual: `demo/diseno/maqueta-panel-pro.html`.

### Archivos

- Nuevos: `src/app/panel/layout.tsx`, `src/app/panel/(marco)/{layout,page}.tsx`, `src/app/panel/ingresar/{page.tsx,formulario.tsx,acciones.ts}`, `src/app/panel/_components/{navegacion.tsx,secciones.ts,icono.tsx}`, `tests/app/ingreso.test.ts`, `tests/e2e/panel-acceso.spec.ts`.
- `src/composition/panel.ts` (`ingresarAlPanel`, `salirDelPanel`, `correo` en `Panel`), `src/adapters/supabase/sesion.ts` (`correo`), `src/app/globals.css`, `tests/app/{abrir-panel.test,sesion-falsa}.ts`, `tests/db/sesion.test.ts`, `README.md`, `tasks.md`.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 2.6 | `tests/e2e/panel-acceso.spec.ts` | Extremo a extremo | N/A (nuevo) | 7 de 8 fallaron sin las pantallas; la de `noindex` pasaba por el 404 de Next.js y se endureció | 164/164 | Tres rechazos, recarga, salida, 360 y 1280 px | Aserciones de renglón único y del pie |
| 2.7 | `tests/app/ingreso.test.ts` y el anterior | Unitaria y extremo a extremo | 11/11 (`abrir-panel`) | Módulo inexistente; 2 fallos por `correo` | 419/419 | Clave, correo, cuenta ajena, envío vacío, 429, 500, salida sin servicio | `cerrarSesion` compartida |
| 2.8 | `tests/e2e/panel-acceso.spec.ts` | Extremo a extremo | N/A (nuevo) | El de 2.6; después 2 fallos por renglones partidos y correo cortado | 164/164 | Menú, Escape, enlace, salida, barra lateral | Sin cambios |

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npx vitest run tests/app`: con `ingreso.test.ts`, dentro de `npm test` 419/419 |
| Ejecución real | Compilación de producción en 3100 contra el entorno de pruebas: ingresar, recargar y salir a 360 y 1280 px; `/panel` responde `Cache-Control: private, no-store` |
| Datos de desarrollo | Mismas huellas de productos, variantes, dueño y archivos. La de cuentas cambió por un ingreso hecho fuera de esta ejecución (20:40 UTC, servidor de desarrollo); las pruebas solo usan el entorno de pruebas |
| Reversión | `src/app/panel/`, las dos funciones de `composition/panel.ts`, el bloque del panel en `globals.css`, sus pruebas y el apartado del README |

### Verificación

- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `npm test`: 25 archivos, 419/419.
- `npm run test:db`: 11 archivos, 352/352.
- `npm run test:e2e`: 164/164.
- `npm run build`: salida 0.

### Desviaciones y decisiones

- El marco está en `src/app/panel/(marco)/layout.tsx` y no en `panel/layout.tsx`, para que el ingreso no lo tenga. `panel/layout.tsx` solo declara `noindex` y los colores.
- `/panel` muestra un saludo y lo que viene, sin cifras; U3c lo cambia por la redirección a productos.
- Las secciones sin pantalla figuran como "Pronto" y no se pueden abrir. Cada corte agrega `ruta` en `secciones.ts`; la barra inferior tiene "Productos" y "Vender" fijos como deshabilitados y hay que convertirlos en enlaces.
- El pie de la barra muestra el nombre del correo; el correo entero queda en `title`. No hay nombre de persona guardado.
- `salir` no exige ser el dueño: solo cierra la sesión de quien la pide. Si el servicio no responde, borra igual las cookies.
- `responsive.spec.ts` "se cierra al salir de él con el teclado" (menú de la tienda, sin cambios) falló una vez y pasó en las demás ejecuciones.
- El entorno de pruebas se detuvo al terminar.
- Líneas: unas 1.090 (pruebas incluidas; estimadas 420); cubierto por `size:exception`.

## U3a: reglas de edición de productos

### Archivos

- Nuevos: `src/domain/resultado.ts`, `src/domain/catalog/{pesos,direccion,edicion,administracion}.ts`, `tests/domain/catalog/{pesos,direccion,edicion}.test.ts`.
- `tasks.md` y este documento.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 3.1 | `tests/domain/catalog/pesos.test.ts` | Unitaria | N/A (nuevo) | Módulo inexistente | 21/21 | 6 textos válidos y 15 rechazados | Sin cambios |
| 3.2 | `tests/domain/catalog/direccion.test.ts` | Unitaria | N/A (nuevo) | Módulo inexistente | 11/11 | Acentos, símbolos, sin caracteres útiles y respaldo de categoría | Sin cambios |
| 3.3 | `tests/domain/catalog/edicion.test.ts` | Unitaria | N/A (nuevo) | Módulo inexistente | 26/26 | Campos, borrador mínimo, precios distintos y faltantes | Sin cambios |
| 3.4 | N/A (solo tipos) | N/A | 51/51 (`tests/domain`) | N/A | `typecheck` salida 0 | Omitida: solo tipos, sin comportamiento | No aplica |

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npm test -- tests/domain`: 7 archivos, 109/109 (línea de base 51/51) |
| Ejecución real | N/A: funciones puras y tipos, sin límite de ejecución |
| Reversión | Los cinco archivos nuevos de `src/domain/` y sus tres pruebas |

### Verificación

- `npm test -- tests/domain`: 109/109.
- `npm test`: 28 archivos, 477/477.
- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `test:db` y `test:e2e` no se ejecutaron: la unidad no toca base ni pantallas.

### Desviaciones y decisiones

- `validarProducto` recibe los textos del formulario (`ProductoIngresado`) y devuelve `Resultado<DatosProducto, ErroresProducto>`, así los mensajes de precio, costo y stock salen del dominio.
- Para guardar se exigen nombre y categoría (escenario "Alta de un borrador"). La base admite un borrador sin categoría; la especificación no lo dice de forma explícita. **Resuelto: el usuario confirmó el 2026-12-31 que la categoría es obligatoria para guardar un borrador.**
- Un stock vacío se guarda como 0; un precio o costo vacío, como null.
- `validarProducto` admite `preciosDistintos` (D6): con precios distintos, el precio vacío se rechaza. Se sumó la función `preciosDistintos`.
- El puerto no incluye `sugerencias()`: se agrega en U4a, que define las opciones y valores que devuelve.
- `ErrorCatalogo` tiene solo `no_autorizado`, `version_desactualizada` y `no_publicable`; cada corte agrega los suyos.
- Líneas: unas 600 (pruebas incluidas; estimadas 320); cubierto por `size:exception`.

### Notas para U3b y U3c

- El diseño no define cómo el editor obtiene las categorías y marcas con sus ids: la lectura pública solo da slugs y `GestionClasificacion` es de U7a. Resolverlo antes del editor (U3c).
- `DatosProducto.stock` es el de la única variante. `guardar_producto` no debe aplicarlo a un producto con opciones (los de muestra y demo) antes de U4a.
- Los códigos de `Faltante` (`nombre`, `descripcion`, `categoria`, `precio`, `variante`) deberían ser los del `detail` de `no_publicable`.

## U3b: guardado atómico de productos

### Archivos

- Nuevos: `supabase/migrations/20261231190000_productos.sql`, `src/adapters/supabase/{errores,administracion}.ts`, `tests/db/productos.test.ts`, `tests/adapters/supabase/administracion.test.ts`.
- `src/composition/panel.ts` (`Panel.catalogo`), `tests/app/abrir-panel.test.ts`, `tests/db/{sesion,autorizacion}.test.ts`, `design.md` (resultado de 3.6), `tasks.md`.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 3.6 | Sondeo temporal en `tests/db/`, borrado después | Base | 352/352 | N/A (comprobación) | `code`, `message` y `details` observados con estado 400 | No aplica | No aplica |
| 3.7 | `tests/db/productos.test.ts`, `tests/db/autorizacion.test.ts` | Base | 352/352 | Al menos 40 fallos sin la migración (la salida se cortó en 40) | Ver 3.8 | Alta, edición, versión, estados, faltantes, costo y tres tipos de cuenta | Sin cambios |
| 3.8 | las mismas | Base | 352/352 | El de 3.7 | 117/118; faltaba `private.direccion_libre` en la lista exacta; después todo en verde | Ídem | `direccion_libre` y `faltantes` compartidas por las funciones |
| 3.9 | `tests/adapters/supabase/administracion.test.ts`, `tests/app/abrir-panel.test.ts`, `tests/db/sesion.test.ts` | Unitaria y base | 477/477 y 352/352 | Módulo inexistente; 2 fallos y 1 fallo por falta de `catalogo` | 498/498 y 397/397 | Traducción, lectura, escritura, rechazo y error inesperado | Sin cambios |

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npm run test:db`: 12 archivos, 397/397 |
| Ejecución real | `abrirPanel().catalogo` con la sesión del dueño en el entorno de pruebas: guardar, rechazo al publicar sin precio, publicar, versión desactualizada, leer y listar |
| Datos de desarrollo | No se aplicó la migración ni se escribió en la base de desarrollo; las pruebas solo usan el entorno de pruebas |
| Reversión | Sin aplicar en desarrollo: quitar la migración, los dos adaptadores, sus pruebas y `catalogo` de `Panel`. Ya aplicada: una migración inversa nueva, completando antes los precios null |

### Verificación

- `npm run test:db`: 12 archivos, 397/397.
- `npm test`: 29 archivos, 498/498.
- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `npm run test:e2e`: 164/164 (incluye la compilación).

### Desviaciones y decisiones

- Se suma el código `transicion_no_valida`, que el diseño no preveía.
- Se completa la dirección que falta, con `update (slug)` y el disparador `products_slug_estable`.
- Con opciones, el precio se escribe en todas las variantes (también las inactivas) y el stock no se toca.
- Un producto sin opciones que no tiene variante activa recibe una al guardarlo.
- El entorno de pruebas se inició y se detuvo al terminar.
- Líneas: unas 1.500 (1.490 adiciones y 8 eliminaciones de código, SQL y pruebas, sin documentos; estimadas 450); cubierto por `size:exception`.

### Para la tarea 3.10

Con la base local en ejecución (`npm run db:start`): `npx supabase migration list` (debe figurar pendiente solo `20261231190000`) y `npx supabase migration up`. No borra datos. No usar `npm run db:reset`.

### Notas para U3c

- `FichaProducto` no trae los nombres de opción: un producto con opciones se reconoce porque sus variantes tienen valores. El editor no debe ofrecer el stock en ese caso.
- La acción debe llamar a `validarProducto` con `preciosDistintos`: la base no impide borrar precios distintos de un borrador con un precio vacío.
- Un borrador sin dirección (dato agregado a mano) debe guardarse antes de publicarlo; si no, publicar falla en una restricción.
- Decisión abierta: los productos creados en el panel quedan con `position` 0, así que se ordenan junto a los primeros de la tienda por id. Falta definir si deben ir al principio o al final.

## U3c: listado, editor y buscador

Referencia visual: `demo/diseno/maqueta-panel-pro.html`.

### Archivos

- Nuevos: `supabase/migrations/20261231200000_productos_primero.sql`, `src/app/panel/page.tsx`, `src/app/panel/(marco)/productos/{page.tsx,listado.tsx,estado.tsx,editor.tsx,valores.ts,esquema.ts,acciones.ts,nuevo/page.tsx,[id]/page.tsx}`, `src/domain/catalog/busqueda.ts`, `tests/app/panel-productos-acciones.test.ts`, `tests/domain/catalog/busqueda.test.ts`, `tests/e2e/panel-productos.spec.ts`.
- Modificados: `src/adapters/supabase/administracion.ts`, `src/domain/catalog/{administracion,edicion,pesos}.ts`, `src/app/panel/_components/{navegacion.tsx,secciones.ts}`, `src/app/globals.css`, sus pruebas, `tests/db/productos.test.ts`, `tests/e2e/panel-acceso.spec.ts`, `README.md`, `docs/bitacora.md`, `design.md`, `specs/gestion-catalogo/spec.md`, `tasks.md`.
- Eliminado: `src/app/panel/(marco)/page.tsx` (el saludo).

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| Orden de productos nuevos | `tests/db/productos.test.ts` | Base | 397/397 | 1 fallo: las altas se ordenaban por id (los casos de no cambiar la posición ya pasaban) | 400/400 | Panel y público, edición, repetición del alta, publicación, inserción directa | Sin cambios |
| `clasificacion()`, `escribirPesos`, `tieneOpciones` | pruebas de adaptador y dominio | Unitaria | 498/498 | 9 fallos y módulo de la acción inexistente | 288/288 en `tests/domain`, `tests/adapters` y `tests/app` | Con y sin datos, fallo de la base, centavos sueltos | Sin cambios |
| 3.11 | `tests/e2e/panel-productos.spec.ts` | Extremo a extremo | 164/164 | 4 fallos y 10 sin ejecutar, sin las pantallas | 175/175 | Vacío, tres estados, errores, opciones, precios distintos, dueño retirado, sin sesión, 404, 360 y 1280 px | Sin cambios |
| 3.12 | la anterior y `panel-acceso.spec.ts` | Extremo a extremo | 164/164 | El de 3.11 | 175/175 | Ídem | Sin cambios |
| 3.13 | `tests/app/panel-productos-acciones.test.ts` | Unitaria | N/A (nuevo) | Módulo inexistente | Verde | Dueño, alta, edición, campos, formulario ilegible, precios distintos, opciones, rechazos | `valores.ts` sacado del módulo de cliente |
| Buscador | `tests/domain/catalog/busqueda.test.ts`, `panel-productos.spec.ts` | Unitaria y extremo a extremo | 175/175 | Módulo inexistente; en el navegador falló el caso de búsqueda (y 4 en cascada) | 537/537 y 176/176 | Mayúsculas, acentos, espacios, caracteres especiales, sin resultados, borrar | Sin cambios |

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npm run test:e2e`: 176/176 |
| Ejecución real | Compilación de producción contra el entorno de pruebas: crear un borrador a 360 px, editarlo, buscarlo y verlo primero en el panel y en la tienda; capturas revisadas a 360 y 1280 px |
| Datos de desarrollo | No se aplicó la migración ni se escribió en la base de desarrollo |
| Reversión | Sin aplicar en desarrollo: quitar la migración, las pantallas, `busqueda.ts` y sus pruebas, y restaurar el saludo de `(marco)/page.tsx`. Ya aplicada: una migración que elimine el disparador `products_nuevos_primero` |

### Verificación

- `npm run test:db`: 12 archivos, 400/400.
- `npm test`: 31 archivos, 537/537.
- `npm run test:e2e`: 176/176.
- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- Intermitente observado una vez: `tests/e2e/responsive.spec.ts` › menú del teléfono › "se cierra al salir de él con el teclado" (menú de la tienda, sin cambios; ya visto en U2b). Pasó en las ejecuciones siguientes.

### Desviaciones y decisiones

- Decisión del usuario: los productos nuevos se muestran primero (disparador `products_nuevos_primero`). No reordena los ya guardados.
- Pedido del usuario durante la unidad: buscador por nombre en el listado. La "ñ" coincide con la "n"; la búsqueda no se conserva al volver del editor.
- Se sumó `clasificacion()` al puerto y al adaptador (el diseño no lo preveía).
- Las pantallas están en `src/app/panel/(marco)/productos/` y no en `src/app/panel/productos/`, para tener el marco.
- "Resumen" quedó como "Pronto" en los dos menús: `/panel` redirige a productos. **Por confirmar.**
- Líneas: unas 1.935 (1.818 adiciones y 117 eliminaciones de código, SQL y pruebas, sin documentos; estimadas 420); cubierto por `size:exception`.
- El entorno de pruebas se detuvo al terminar.

### Para la tarea 3.14

Con la base local en ejecución: `npx supabase migration list` (debe figurar pendiente solo `20261231200000`) y `npx supabase migration up`. No borra datos. Sin esa migración, un producto creado en el panel queda con posición 0.

### Notas para U3d

- El editor recibe `estado` y ya muestra su etiqueta; los botones de publicar y archivar van junto a ella y deben deshabilitarse con cambios sin guardar (hoy no hay un indicador de cambios: `sinTocar` solo controla el mensaje).
- `guardarProducto` ya traduce `no_publicable`; `cambiarEstado` del puerto está listo.

## U3d: publicar, archivar y aviso

### Archivos

- `src/app/panel/(marco)/productos/{acciones.ts,editor.tsx,esquema.ts}`: acción `cambiarEstadoProducto`, botones de estado e indicador de cambios sin guardar.
- `src/domain/catalog/{repository,administracion}.ts`, `src/adapters/supabase/{catalog,errores}.ts`, `src/adapters/in-memory/catalog.ts`, `src/app/(catalog)/layout.tsx`: `origenDelAviso` en lugar de `esDemo` y código `transicion_no_valida`.
- Pruebas: `tests/e2e/panel-productos.spec.ts`, `tests/contract/catalog-repository.contract.ts`, `tests/app/panel-productos-acciones.test.ts`, `tests/adapters/supabase/{administracion,catalog}.test.ts`, `tests/db/catalog.test.ts`.
- `README.md`, `design.md`, `tasks.md`.
- Sin migración.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 3.15 | `tests/e2e/panel-productos.spec.ts` | Extremo a extremo | 176/176 del corte anterior (commit `d7ddaa6`) | 8 fallos: 5 casos nuevos y 3 en cascada; 173 pasaron | 181/181 | Publicar, faltantes, sin dirección, archivar y restaurar, otra cuenta, sin borrado | Sin cambios |
| 3.16 | contrato, `tests/adapters/supabase/catalog.test.ts` | Unitaria y base | 537/537 | `origenDelAviso is not a function` | 557/557 y 405/405 | Demo, muestra, solo del dueño, ocultos, sin productos, orígenes mezclados | Sin cambios |
| 3.17 | `tests/app/panel-productos-acciones.test.ts`, `administracion.test.ts` | Unitaria | 537/537 | 25 fallos en los archivos focalizados (incluye los de 3.16) | 557/557 | Tres estados, pedidos ilegibles, cuatro rechazos, sin dirección | Un solo `pedir` para guardar y cambiar de estado |
| 3.18 | las de 3.16 | Unitaria y base | 537/537 | El de 3.16 | 557/557 y 405/405 | Ídem | Textos del aviso en `AVISOS` |

Las pruebas de base (contrato y orígenes mezclados) no tienen RED observado: `test:db` se ejecutó después de GREEN. El RED del mismo contrato se observó con el adaptador en memoria.

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npm run test:e2e`: 181/181 |
| Ejecución real | Compilación de producción contra el entorno de pruebas a 360 px: publicar y ver el producto en la tienda sin aviso, archivar, restaurar. No se hizo revisión visual con capturas |
| Datos de desarrollo | No se aplicó nada ni se escribió en la base de desarrollo |
| Reversión | Los archivos de la unidad; no hay migración |

### Verificación

- `npm run test:db`: 12 archivos, 405/405.
- `npm test`: 31 archivos, 557/557.
- `npm run test:e2e`: 181/181.
- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- Sin intermitencias observadas.

### Desviaciones y decisiones

- `src/app/(catalog)/page.tsx` figuraba en 3.18 y no cambió: nunca usó `esDemo`; el aviso está en el layout.
- `transicion_no_valida` pasó a ser un rechazo tipado en lugar de una excepción.
- Un borrador sin dirección se resuelve en la acción, sin migración.
- **Por confirmar:** "Archivar" no pide confirmación (se revierte con "Restaurar"), y "Archivar" y "Restaurar" siguen habilitados con cambios sin guardar.
- El entorno de pruebas se detuvo al terminar.
- Líneas: 677 (599 adiciones y 78 eliminaciones de código y pruebas; más 17 del README; estimadas 380); cubierto por `size:exception`.

### Para la tarea 3.19

Sin migración que aplicar. Commit sugerido: `feat(panel): publicar y archivar productos`.
