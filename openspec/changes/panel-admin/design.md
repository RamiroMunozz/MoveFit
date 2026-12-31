# Diseño: panel de administración (`panel-admin`)

## Enfoque técnico

El panel se agrega al lado del sitio público, sin compartir cliente ni puerto con él.

- **Sitio público:** sigue leyendo con la clave publicable, sin sesión, por `CatalogRepository`.
- **Panel:** rutas `/panel` con Server Components y server actions. Usa un cliente con la sesión del dueño y puertos propios.
- **Base de datos:** es la barrera final. RLS y una lista de administradores deciden quién entra; las operaciones de varias filas son funciones transaccionales.
- **Dominio:** las reglas de edición y de ventas son funciones puras en `src/domain/`, sin Next.js ni Supabase.

```text
Visitante ─→ (catalog)/… ─→ composition/catalog ─→ cliente público ──→ rol anon ───────────┐
                                                                                            ├─→ RLS ─→ Postgres / Storage
Dueño ─→ proxy ─→ /panel/… ─→ composition/panel ─→ cliente con sesión → rol authenticated ─┘
          (refresca)            (verifica al dueño)
```

Implementa los requisitos de `specs/` de este cambio. CodeGraph no tiene índice en el repositorio, así que se leyeron los archivos directamente.

## Decisiones de arquitectura

### D1. Entorno de pruebas: segundo proyecto local, generado

**Elección.** Un segundo entorno de Supabase en `.pruebas/`, ignorado por git y generado por un script antes de iniciarlo:

- copia `supabase/migrations/` y deriva `config.jsonc` de la configuración real: `project_id` pasa a `MoveFit-pruebas` y los puertos `543xx` a `553xx`. Si un reemplazo no encuentra lo esperado, falla;
- agrega una migración que solo existe allí y crea la tabla marcadora `entorno_pruebas.marca`.

`npm run test:db` y `npm run test:e2e` pasan por un ejecutor (`scripts/pruebas/ejecutar.ts`) que pide las claves al entorno en ejecución, las pone en el proceso y lanza Vitest, o la compilación y Playwright. No lee ni escribe archivos `.env`. Las variables del proceso tienen prioridad sobre `.env.local`.

Antes de escribir hay dos controles:

1. **Destino:** equipo local y puertos `55321` y `55322`.
2. **Marcador:** `replaceCatalog` exige la tabla marcadora en la misma transacción que borra. Si falta, no cambia nada.

Con el marcador comprobado, los datos `store` y las ventas de ese entorno son descartables y se borran. `assertOnlyDisposableData` deja de usarse.

**Alternativas.** Otra base en el mismo Postgres: Auth y Storage no se separan. Un esquema aparte: las migraciones nombran `public`. Una configuración duplicada y versionada: se desactualiza.

**Motivo.** Un puerto mal configurado no alcanza para borrar datos reales, porque la base de desarrollo no tiene el marcador. Ejecutar Vitest sin el ejecutor también se niega.

**Verificación que puede detener el corte 0:** los dos entornos a la vez en la máquina. Si no se puede, los comandos los alternan y el resto no cambia.

### D2. Autorización: lista de una sola cuenta en el esquema `private`

**Elección.** `private.administradores` guarda como máximo una fila. `private.es_administrador()` compara con `auth.uid()`, y todas las políticas de `authenticated` la usan.

```sql
create table private.administradores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  unico boolean not null default true
    constraint administradores_unico unique
    constraint administradores_unico_valor check (unico),
  creado_en timestamptz not null default now()
);

create function private.es_administrador() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from private.administradores
                     where usuario_id = (select auth.uid())) $$;
```

`public.es_dueno()` la expone a `authenticated`, para que la aplicación pregunte. Las políticas usan `(select private.es_administrador())`, evaluada una vez por consulta.

**Alternativas.** Un dato en el JWT: retirar el permiso tardaría hasta el vencimiento del token. `authenticated using (true)`: autoriza a cualquier cuenta.

**Motivo.** Quitar la fila corta el acceso en la siguiente operación, como pide `acceso-panel`.

### D3. Sesión: cookies `httpOnly`, sin cliente de Supabase en el navegador

**Elección.** `@supabase/ssr` solo en el servidor. Nuestro adaptador de cookies fuerza `httpOnly`, `sameSite: "lax"`, `path: "/"` y `secure` cuando la solicitud es HTTPS.

- **`src/proxy.ts`** (matcher `/panel/:path*`): refresca la sesión con `getClaims()`, copia las cookies a la solicitud y a la respuesta, y agrega `Cache-Control: private, no-store`. Un GET sin sesión, salvo el ingreso, se redirige a `/panel/ingresar` conservando las cookies. Un POST sigue: responde la acción.
- **`abrirPanel()`** en `src/composition/panel.ts`: verifica `getClaims()` y `es_dueno()`, y solo entonces entrega los repositorios. Sin permiso, redirige al ingreso. **No hay otra forma de obtener un repositorio del panel**, así que una página o acción nueva no puede olvidar el control.
- Las páginas, las acciones y las rutas llaman a `abrirPanel()`. El layout no protege, porque no se vuelve a ejecutar al navegar.

El ingreso usa `signInWithPassword` y después `es_dueno()`. Si no es el dueño, cierra la sesión y muestra el mismo mensaje que una contraseña incorrecta. La salida cierra solo ese dispositivo (`scope: "local"`).

**Alternativas.** Cookies legibles por JavaScript, que es lo que necesita un cliente en el navegador: exponen la sesión ante un XSS. Controlar solo en `proxy`: la documentación de Next.js indica que no debe ser la única defensa.

### D4. Escritura: funciones `security invoker` con error estable

**Elección.** Las funciones están en `public`, con `security invoker` y `search_path = ''`. Se revoca `EXECUTE` a `public`, `anon` y `service_role`, y se concede a `authenticated`. Empiezan comprobando al dueño y RLS vuelve a comprobarlo en cada tabla.

`authenticated` recibe permisos por columna. No recibe `origin`, así que lo creado en el panel siempre es `store`, ni `delete` sobre productos, variantes o ventas.

Los errores de negocio usan `errcode = 'P0001'`, un código fijo en `message` y datos en JSON en `detail`. El adaptador los traduce a un resultado tipado; cualquier otro error se lanza.

| Código | Cuándo |
|---|---|
| `no_autorizado` | No es el dueño |
| `version_desactualizada` | El producto cambió desde que se abrió |
| `no_publicable` | Falta algo; `detail` enumera qué |
| `transicion_no_valida` | El estado actual no admite el pedido |
| `variante_ajena`, `foto_no_encontrada`, `limite_fotos` | Referencia o cantidad no válida |
| `nombre_repetido`, `en_uso` | Categorías y marcas |
| `stock_insuficiente`, `variante_no_vendible`, `total_cambiado`, `venta_ya_registrada` | Ventas |

**Alternativas.** Varias llamadas REST: no son atómicas. `security definer`: un olvido en la función saltea RLS. Conexión directa a Postgres: elude RLS.

**Costo aceptado.** Con su propia sesión, el dueño podría escribir columnas permitidas llamando a la API, sin pasar por la función. Nadie más puede.

### D5. Edición desactualizada: versión por producto

**Elección.** `products.version integer not null default 1`. Toda operación sobre un producto recibe la versión que vio la pantalla, bloquea la fila, la compara y la incrementa. Vender y anular también la incrementan. Las operaciones de fotos devuelven la versión nueva, que el editor adopta para no invalidar su propio formulario.

**Alternativas.** Comparar solo el stock: no detecta otros cambios. Guardar el stock como diferencia: evita rechazos, pero contradice la especificación.

**Orden de bloqueo, siempre igual:** venta → productos por id → variantes por id. Evita bloqueos cruzados.

### D6. Precio en las variantes, ahora opcional; costo en el producto

**Elección.**

- `variants.price_centavos` admite null, para guardar un borrador sin precio. El control diferido existente se amplía: una variante activa de un producto publicado MUST tener precio.
- `products.costo_centavos numeric` es opcional. Null significa "no cargado", nunca cero.
- El panel escribe un solo precio en todas las variantes. Si las guardadas difieren, muestra el campo vacío con un aviso y exige ingresarlo.

**Alternativas.** Precio en `products`: dos fuentes de verdad y migrar la lectura pública. Costo en una tabla aparte: innecesario, porque `anon` tiene permisos por columna y una prueba compara la lista exacta.

**Motivo.** El sitio público no cambia: solo ve publicados, que siempre tienen precio.

### D7. Variantes con identidad estable

**Elección.** El editor envía la lista completa, cada una con su id o null. En una transacción, la función:

1. desactiva todas las variantes del producto;
2. actualiza las que traen id, si pertenecen al producto;
3. para las nuevas, reutiliza una inactiva con los mismos valores o inserta otra.

Las que no se envían quedan inactivas. Desactivar primero permite intercambiar valores sin chocar con el índice de combinaciones activas. En el dominio, `combinarVariantes` arma las combinaciones y conserva el id al agregar o renombrar un valor.

**Alternativa.** Borrar e insertar: rompe las ventas y los futuros combos.

### D8. Dirección web

`slugDesde(nombre)` normaliza en el dominio, y la función agrega `-2`, `-3`… si está ocupada. Se genera **al crear** y no cambia al editar ni renombrar. La restricción única cubre la carrera. Un nombre sin caracteres útiles usa `producto` o `categoria`.

### D9. Atributos en tabla propia

`atributos_producto` sigue el patrón de `imagenes_producto`: orden, RLS con `private.is_visible` y permisos por columna. Un índice único sobre `(producto_id, lower(nombre))` impide repetir. El guardado reemplaza la lista completa, porque nada la referencia. Se descartó `jsonb`: pierde esas reglas.

### D10. Fotos: subida firmada y nombre aleatorio

**Elección.**

1. El navegador reduce la foto a 1600 px de lado mayor y la recodifica en WebP, o en JPEG con fondo blanco si no puede. Recodificar elimina la ubicación.
2. Una acción verifica al dueño, genera `store/<64 hex aleatorios>.<ext>` y devuelve una URL firmada.
3. El navegador sube a esa URL. Nunca recibe la sesión.
4. Otra acción registra la foto; la función comprueba que el archivo exista en Storage.

Máximo: **8 fotos por producto**. El límite de 5 MB y los tipos los aplica el bucket.

**Alternativas.** Pasar la foto por una server action: límite de 1 MB. Subir con la sesión en el navegador: contradice D3. Usar el hash como nombre: exige `crypto.subtle`, que falta fuera de un contexto seguro, y hace que dos productos compartan archivo.

**Quitar.** Primero se borra el registro y después el archivo. La política de Storage solo permite borrar `store/…` sin referencias. Si el segundo paso falla, queda un archivo sin uso, que se registra en el servidor y no afecta al dueño.

**Texto alternativo.** Null significa automático: el sitio ya lo compone con el nombre del producto. El panel muestra ese texto y permite reemplazarlo.

**Lectura en el panel.** `/panel/imagenes/[...ruta]`, con la sesión y `private, no-store`. Se muestra con `next/image` y `unoptimized`, para que el optimizador no guarde borradores.

### D11. Ventas: copia por renglón e idempotencia por id

**Elección.** La página del formulario genera el id de la venta. La función toma un bloqueo por ese id y, si la venta ya existe con los mismos renglones, la devuelve sin cambiar nada.

El formulario envía además el total que vio el dueño. Si el precio cambió, se rechaza con `total_cambiado`, para que no confirme un monto distinto.

Los renglones guardan copias y referencias que pasan a null si el producto se elimina. Así quitar la demo no falla ni altera el historial.

**Alternativas.** Deshabilitar el botón: no cubre reintentos de red. Descontar con un trigger: oculta la regla y complica los pedidos pendientes.

### D12. Validación en tres niveles

| Nivel | Responsabilidad |
|---|---|
| Zod en la acción | Forma y tipos de lo recibido; rechaza claves desconocidas |
| Dominio | Reglas y mensajes por campo en español |
| Base de datos | Integridad, permisos y concurrencia |

Zod pasa a `dependencies`. El dominio no lo importa. El editor llama a la acción con un objeto y mantiene su estado, así un rechazo no pierde lo escrito. El panel requiere JavaScript; el sitio público no cambia.

### D13. Aviso según los datos visibles

`esDemo()` se reemplaza por `origenDelAviso(): Promise<"demo" | "sample" | null>`. Con productos solo del dueño, o sin productos, no hay aviso.

## Modelo de datos

```text
auth.users ─1:1─ private.administradores

categories ─< products ─< variants
marcas ────< products ─< atributos_producto
             products ─< imagenes_producto
ventas ─< renglones_venta ┄> products, variants   (on delete set null)
```

| Objeto | Cambio |
|---|---|
| `products` | `version`, `costo_centavos` |
| `variants` | `price_centavos` admite null |
| `atributos_producto` | `id`, `producto_id` (cascade), `nombre`, `valor`, `posicion` |
| `ventas` | `id`, `numero` (identity), `estado`, `total_centavos`, `confirmada_en`, `anulada_en` |
| `renglones_venta` | `id`, `venta_id`, `posicion`, `producto_id`, `variante_id`, `nombre_producto`, `nombres_opciones`, `valores_opciones`, `cantidad`, `precio_centavos`, `costo_centavos` (null: sin costo) |

Reglas de `ventas`: `estado in ('confirmada', 'anulada')`, `anulada_en` presente solo si está anulada, y un trigger que solo admite pasar de confirmada a anulada. `renglones_venta` tiene `unique (venta_id, variante_id)` y `cantidad` entre 1 y 1.000.000.

Permisos: `anon` agrega solo las columnas públicas de `atributos_producto`. `service_role` sigue sin permisos. Una prueba compara la lista exacta de `authenticated`, igual que hoy la de `anon`.

### Funciones

```text
es_dueno() → boolean
guardar_producto(p_id uuid, p_version integer, p_datos jsonb) → { id, slug, version }
cambiar_estado_producto(p_id, p_version, p_estado) → version
agregar_foto(p_producto, p_version, p_ruta) → { id, version }
ordenar_fotos(p_producto, p_version, p_ids uuid[]) → version
describir_foto(p_foto, p_version, p_texto) → version
quitar_foto(p_foto, p_version) → { ruta, version }
guardar_categoria(p_id, p_nombre, p_padre, p_slug) → id
guardar_marca(p_id, p_nombre) → id
registrar_venta(p_id uuid, p_renglones jsonb, p_total_esperado numeric) → id
anular_venta(p_id uuid) → { renglones_sin_stock }
```

- `guardar_producto` con `p_version` null es un alta. Repetirla con el mismo id devuelve el producto ya creado.
- `cambiar_estado_producto` admite borrador → publicado, borrador o publicado → archivado, y archivado → borrador.
- Las categorías nuevas van al final. Un bloqueo de transacción y una comparación en minúsculas entre hermanas impiden repetir nombres. No se usa un índice único porque los datos actuales no lo garantizan.
- Eliminar una categoría o marca es un `delete` directo: las claves foráneas lo rechazan si está en uso, sin carreras.

### `registrar_venta`, paso a paso

1. Comprobar al dueño y tomar `pg_advisory_xact_lock` por el id.
2. Si la venta existe: mismos renglones, devolver el id; otros, `venta_ya_registrada`.
3. Bloquear los productos y luego las variantes, ordenados por id.
4. Exigir variante activa, producto no archivado y precio cargado.
5. Comparar cantidades con el stock e informar todos los faltantes.
6. Calcular el total y compararlo con el esperado.
7. Insertar la venta y los renglones con sus copias, descontar el stock e incrementar las versiones.

`anular_venta` bloquea la venta. Si ya está anulada, termina sin cambios. Si no, devuelve el stock, también a variantes inactivas, e informa los renglones cuya variante ya no existe.

## Contratos del dominio

```ts
// src/domain/resultado.ts
export type Resultado<T, E> =
  | { readonly ok: true; readonly valor: T }
  | { readonly ok: false; readonly error: E };

// src/domain/catalog/administracion.ts
export interface AdministracionCatalogo {
  listar(): Promise<readonly ResumenProducto[]>;
  obtener(id: string): Promise<FichaProducto | null>;
  sugerencias(): Promise<Sugerencias>; // opciones, valores y atributos ya usados
  guardar(id: string, version: number | null, datos: DatosProducto):
    Promise<Resultado<{ id: string; version: number }, ErrorCatalogo>>;
  cambiarEstado(id: string, version: number, estado: ProductStatus):
    Promise<Resultado<{ version: number }, ErrorCatalogo>>;
}
// GestionFotos y GestionClasificacion (categorías y marcas) son puertos aparte.

// src/domain/ventas/repositorio.ts
export interface RegistroVentas {
  vendibles(): Promise<readonly VarianteVendible[]>;
  registrar(venta: VentaNueva): Promise<Resultado<{ id: string }, ErrorVenta>>;
  listar(antesDe?: number): Promise<PaginaVentas>; // 30 por página, por número
  obtener(id: string): Promise<Venta | null>;
  anular(id: string):
    Promise<Resultado<{ renglonesSinStock: readonly string[] }, ErrorVenta>>;
}
```

| Función pura | Regla |
|---|---|
| `leerPesos(texto)` | Acepta `12500` y `12.500`; rechaza signo, decimales y otros textos |
| `validarProducto(datos)` | Errores por campo |
| `faltantesParaPublicar(ficha)` | Qué falta; se usa en el panel y coincide con la base |
| `combinarVariantes(opciones, actuales)` | Combinaciones con ids conservados |
| `vistaPrevia(ficha)` | Un `Product` para reutilizar `ProductDetail` |
| `validarVenta(renglones)`, `totalVenta(renglones)` | Cantidades, repetidos y total en `Centavos` |

El editor lee lo que se puede elegir con `clasificacion(): Promise<Clasificacion>`, parte de `AdministracionCatalogo`: categorías principales con sus subcategorías y marcas, con sus ids y en el orden de la tienda. Es solo lectura; administrarlas sigue en `GestionClasificacion` (U7a).

`Product` y `ProductRecord` suman `atributos`. El costo, el stock y la versión no entran nunca en `Product`; `createProduct` copia los campos por nombre.

## Pantallas

| Ruta | Contenido |
|---|---|
| `/panel/ingresar` | Correo y contraseña |
| `/panel` | Redirige a productos |
| `/panel/productos` | Listado con estado y stock |
| `/panel/productos/nuevo`, `/panel/productos/[id]` | Editor |
| `/panel/productos/[id]/vista-previa` | Detalle como se publicaría |
| `/panel/clasificacion` | Categorías, subcategorías y marcas |
| `/panel/ventas`, `/panel/ventas/nueva`, `/panel/ventas/[id]` | Historial, registro y anulación |

- **Navegación:** en pantallas angostas, un menú desplegable como el del sitio y "Registrar venta" siempre a la vista. Desde `lg`, una barra lateral. Las secciones salen de una lista, para sumar las próximas.
- **Editor:** una columna en el teléfono, con "Guardar" fijo abajo; dos desde `lg`. Las variantes son tarjetas en el teléfono y tabla desde `md`. Los controles miden al menos 44 px.
- **Alta:** las fotos se habilitan después del primer guardado, porque necesitan el producto.
- **Publicar:** deshabilitado mientras haya cambios sin guardar.
- **Vista previa:** `ProductDetail` recibe las rutas base de enlaces e imágenes; por defecto, las públicas.
- **Fechas:** guardadas con zona y mostradas en la hora de Argentina.
- No se agrega `loading.tsx`, y el panel declara `noindex`.

## Flujo de un guardado

```text
Editor ─→ acción ─→ abrirPanel() ─→ Zod ─→ dominio ─→ guardar_producto()
   ↑                    │ no es dueño           │ no válido        │
   │                    └─→ /panel/ingresar     │                  ├─ versión distinta: "Recargue"
   └──────────── errores por campo ─────────────┘                  └─ correcto: versión nueva + refresh()
```

El sitio público lee en cada solicitud, así que no hay caché que invalidar.

## Cambios de archivos

| Archivo | Acción | Descripción |
|---|---|---|
| `scripts/pruebas/{entorno,ejecutar}.ts` | Crear | Generar, iniciar, detener y usar el entorno de pruebas |
| `scripts/catalog/{store,pruebas,reset,env}.ts` | Modificar | Marcador, ventas en la guarda del reinicio, puertos |
| `scripts/catalog/cuenta.ts`, `cli.ts` | Crear / Modificar | Comando de la cuenta del dueño |
| `supabase/migrations/*` | Crear | Una por corte de base: administración, productos, variantes, atributos, fotos, clasificación y ventas |
| `supabase/config.jsonc` | Modificar | `enable_signup: false`, `minimum_password_length: 12` |
| `src/domain/resultado.ts` | Crear | Resultado de una escritura |
| `src/domain/catalog/{administracion,edicion,variantes,pesos,direccion}.ts` | Crear | Puertos y reglas de edición |
| `src/domain/ventas/{venta,repositorio}.ts` | Crear | Reglas y puerto de ventas |
| `src/domain/catalog/{product,record,repository}.ts` | Modificar | Atributos y `origenDelAviso` |
| `src/adapters/supabase/{sesion,errores,administracion,fotos,clasificacion,ventas}.ts` | Crear | Cliente con sesión y adaptadores del panel |
| `src/adapters/{supabase,in-memory}/catalog.ts`, `sample-catalog.ts` | Modificar | Atributos y aviso |
| `src/composition/panel.ts`, `src/proxy.ts` | Crear | Acceso verificado y refresco de sesión |
| `src/app/panel/**` | Crear | Pantallas, acciones, esquemas Zod y ruta de imágenes |
| `src/app/_components/{product-detail,galeria-producto,option-selector,href-producto}` | Modificar | Atributos y rutas base |
| `src/app/(catalog)/{layout,page}.tsx`, `_components/category-nav.tsx` | Modificar | Aviso y cantidad variable de categorías |
| `playwright.config.ts`, `vitest.db.config.mts`, `tests/**`, `package.json`, `.gitignore` | Modificar | Entorno, pruebas, comandos y dependencias |
| `README.md`, `src/domain/README.md`, `openspec/config.yaml`, `docs/bitacora.md` | Modificar | Uso y decisiones |

El **comando de la cuenta** rechaza destinos no locales, pide la contraseña sin mostrarla y nunca la recibe como argumento. Valida el mínimo de 12, crea la cuenta o cambia la contraseña con la API de administración, la registra como dueña y cierra sus sesiones. Si ya hay un dueño con otro correo, se niega.

## Estrategia de pruebas

TDD estricto: primero la prueba que falla.

| Capa | Qué | Cómo |
|---|---|---|
| Unitarias | Reglas del dominio, traducción de errores, esquemas, generación del entorno, matcher del proxy | `npm test`, sin Docker; `next/experimental/testing/server` para el proxy |
| Base de datos | Permisos exactos por rol; dueño, otra cuenta y público contra cada tabla, función y archivo; atomicidad; versión; ids estables | `npm run test:db`, por la API y con cuentas reales |
| Concurrencia | Última unidad, doble envío, venta contra edición, anulación repetida | Dos conexiones simultáneas |
| Contrato | Atributos y aviso en las dos fuentes públicas | Suite existente |
| Extremo a extremo | Ingreso y rechazo, alta completa, vista previa, venta y anulación, en 360 px y escritorio | `npm run test:e2e` |

Cada archivo de prueba del panel limpia lo que crea. No se hace un adaptador en memoria del panel: solo lo usarían las pruebas y no reproduciría RLS ni los bloqueos. La foto se prueba con una imagen que tiene ubicación y se inspecciona el archivo guardado.

## Matriz de amenazas

Hay rutas nuevas y procesos lanzados por scripts.

| Límite | Aplica | Diseño | Pruebas RED |
|---|---|---|---|
| Rutas que parecen documentación | N/A: no se clasifican archivos ejecutables | — | — |
| Selección de repositorio git | N/A: no se usa git | — | — |
| Estado de commit | N/A: no se usa git | — | — |
| Estado de push | N/A: no se usa git | — | — |
| Comandos de PR | N/A: no se usan | — | — |
| Procesos: CLI, Vitest y Playwright | Aplica | Programa y argumentos fijos, sin shell; se propaga el código de salida | Un argumento desconocido se rechaza; un proceso que falla da estado distinto de cero |
| Destino de las pruebas | Aplica | Equipo, puertos y marcador antes de escribir | Desarrollo, equipo remoto y base sin marcador: se niega sin cambios |
| Rutas y acciones del panel | Aplica | `abrirPanel()` en cada una | Sin sesión, otra cuenta y dueño retirado, por página y por acción |
| Ruta de fotos del panel | Aplica | Misma expresión que la base; 404 uniforme | Ruta con `..`, foto ajena sin sesión y encabezado `no-store` |

## Preparación para los cambios siguientes

No se construye nada de esto. Se comprobó que el modelo lo admite sin rehacerlo.

| Cambio | Cómo encaja |
|---|---|
| `contenido-editable` | Tablas propias que referencian `products.id`, estable porque los productos no se borran. Reutiliza `es_administrador`, `abrirPanel`, la subida firmada y la lista de secciones |
| `ofertas-combos` | Precio de oferta como columna opcional; combos en tablas propias sobre `variants.id`. El renglón ya guarda el precio cobrado, y el vigente se lee en un solo lugar |
| `estadisticas` | Los renglones tienen cantidad, precio, costo, fecha y producto. El costo null permite separar "sin dato" de ganancia. Las visitas necesitan su propio registro |
| Carrito | Suma el estado `pendiente`, vuelve opcional `confirmada_en` y extrae los pasos 3 a 7 para confirmar con las mismas reglas |

**Límite para estadísticas:** los renglones no copian categoría ni marca. Se obtienen del producto actual, y se pierden si es un producto demo eliminado.

## Migración y despliegue

- Migraciones aditivas, una por corte. Las aplicadas no se editan.
- `price_centavos` null obliga a revertir en orden: antes de restaurar `not null`, completar los precios de los borradores.
- Al cambiar `config.jsonc` hay que detener e iniciar la base local.
- El orden de cortes es el de la propuesta. El aviso (D13) entra en el 2b, cuando el dueño puede publicar.
- En el proyecto alojado se repiten a mano el registro cerrado y el mínimo de contraseña. El README lo documenta.

## Qué se verificó y qué no

**Verificado en los paquetes instalados.** Next.js 16.5.3: `proxy.ts` y su matcher, runtime de Node, cookies asíncronas y solo modificables en acciones y rutas, control de origen, límite de 1 MB, `refresh()`, `unoptimized` y utilidades de prueba del proxy. Supabase JS 2.121.0: `getClaims()`, `signInWithPassword`, `signOut` con alcance, `createUser`, `updateUserById`, URL firmada de subida (2 horas, requiere permiso de inserción) y reintentos solo en lecturas.

**No verificado.** No hubo acceso a la documentación en línea ni a una terminal. Comprobar al inicio del corte indicado:

| Corte | Punto |
|---|---|
| 0 | `--workdir`, `status` en JSON y `migration up` en la CLI 3.8.0; dos entornos a la vez; puertos `553xx` libres en Windows |
| 1a | Con el registro cerrado, la CLI sigue creando claves y la API de administración crea cuentas; efecto de borrar `auth.sessions` |
| 1b | `@supabase/ssr` no está instalado: versión compatible, firma de `getAll` y `setAll`, y encabezados de caché |
| 2a | Cómo devuelve PostgREST `message` y `detail` de un `P0001` |
| 5a | Permisos de `authenticated` sobre `storage.objects` desde una función; CORS de la subida; HEIC y WebP en un iPhone real |

### Resultado del corte 0 (U0a, 2026-12-30)

- **Los dos entornos conviven.** Con ambos en ejecución, los contenedores de MoveFit usan unos 0,85 GiB de los 7,7 GiB de Docker. No hace falta alternarlos.
- CLI 3.8.0: `--workdir`, `migration up` y `status --output-format json` funcionan. `status` devuelve claves planas: `API_URL`, `DB_URL`, `PUBLISHABLE_KEY` y `SECRET_KEY`, entre otras. Puertos 55321 y 55322 libres.
- La marca es la migración `20000101000000_entorno_pruebas.sql`, anterior a las reales, para que `migration up` acepte las nuevas sin `--include-all`.
- `pruebas:detener` descarta los datos (`stop --project-id MoveFit-pruebas --no-backup`), así cada inicio parte de cero. Si se cambia o quita una migración aplicada, hay que detener antes de iniciar.
- La CLI recibe `--agent no`: si detecta un agente, escribe sus errores en la salida normal, que se descarta porque contiene las claves. Tampoco hereda variables `SUPABASE_*`.

### Resultado de la comprobación de la cuenta (U1b, 2026-12-30)

- Con `enable_signup: false`, la API de administración sigue creando cuentas, el dueño ingresa y `signUp` responde `signup_disabled`.
- Cambiar la contraseña con la API de administración ya borra las sesiones; el comando las borra igual, para no depender de la versión de Auth.
- Sin sesión, Auth rechaza `getUser` y la renovación, pero **un token de acceso ya emitido sigue valiendo en la base hasta vencer** (1 hora). Quitar la fila de `private.administradores` sí corta el acceso de inmediato (D2). Para U2a: `getClaims()` puede verificar el token sin consultar a Auth.
- `supabase stop` sin `--no-backup` y `start` conservan los datos y aplican el cambio de `config.jsonc` (comprobado en el entorno de pruebas).

### Resultado del corte U2a (2026-12-30)

- `@supabase/ssr` 0.12.7 (pide `supabase-js` ^2.114.0). `setAll` recibe las cookies y, además, los encabezados `Cache-Control`, `Expires` y `Pragma`, solo en la primera escritura de cada cliente; hace falta un cliente por solicitud.
- La librería las deja con `httpOnly: false` y sin `secure`, así que el adaptador fuerza esos atributos.
- En `proxy`, el `Cache-Control` propio prevalece en las redirecciones; las páginas todavía no existen, así que U2b tiene que comprobarlo en una página real.

### Resultado del corte U3b (2026-12-31)

- PostgREST devuelve un `P0001` con estado 400, `code: "P0001"`, el texto de `raise` en `message`, el de `detail` sin cambios en `details` y `hint: null`.
- `guardar_producto` y `cambiar_estado_producto` son `security invoker`, así que no pueden usar `select *` sobre `products`: `authenticated` no lee `origin`.
- Transiciones no admitidas: `transicion_no_valida`. Desde U3d está en `ErrorCatalogo` y el panel lo explica.
- `guardar_producto` completa la dirección de un borrador que no la tiene (solo posible en datos agregados a mano). `authenticated` recibe `update (slug)` y el disparador `products_slug_estable` le impide cambiar una ya asignada.
- Un envío repetido y dos nombres iguales simultáneos se serializan con un bloqueo de transacción antes de elegir la dirección.

### Resultado del corte U3c (2026-12-31)

- **Orden (decisión del usuario):** los productos creados en el panel se muestran primero, en el panel y en la tienda. La migración `20261231200000_productos_primero.sql` agrega el disparador `products_nuevos_primero`: un alta de `authenticated` sin posición (0) toma `min(position) - 1`. `guardar_producto` ya serializa las altas con un bloqueo. Editar, publicar o archivar no cambia la posición. Los comandos locales escriben la posición y no se ven afectados. Los productos ya guardados no se reordenan.
- La acción relee la ficha antes de validar: de lo guardado, no de la pantalla, salen `preciosDistintos` y si el producto tiene opciones (y entonces no se escribe stock).
- Las pantallas están en `src/app/panel/(marco)/productos/`, dentro del marco con sesión. `/panel` redirige desde `src/app/panel/page.tsx`, así que "Resumen" quedó como sección "Pronto", sin pantalla.

- **Buscador del listado (pedido del usuario):** `filtrarPorNombre` en `src/domain/catalog/busqueda.ts`, pura, aplicada en el navegador sobre la lista ya cargada (`listado.tsx`). Compara texto normalizado (sin mayúsculas, acentos ni espacios de más; "ñ" coincide con "n") con `includes`, así que la consulta nunca llega a la base ni se interpreta (CP5). No se guarda en la dirección: al volver del editor la búsqueda empieza vacía. Si el catálogo creciera hasta paginar, habrá que buscar en la base.

### Resultado del corte U3d (2026-12-31)

- Sin migración. Publicar, archivar y restaurar usan `cambiar_estado_producto` desde la acción `cambiarEstadoProducto`, que pasa por `abrirPanel()`.
- "Publicar" se deshabilita mientras lo escrito difiera de lo último guardado; volver al valor guardado la habilita. "Archivar" y "Restaurar" no se deshabilitan: no descartan lo escrito.
- Un borrador sin dirección (dato agregado a mano) y sin otro faltante fallaría en la restricción `products_published_complete`: la acción lo detecta y pide guardar primero, que es cuando se crea la dirección. Con otros faltantes responde la base.
- `origenDelAviso()` consulta solo `origin` de los productos visibles; "demo" prevalece sobre "sample". La portada no cambió: el aviso está en el layout del catálogo.

## Riesgos

- **Bloqueo del ingreso:** el servidor hace los ingresos, así que el límite de intentos de Auth ve una sola dirección. Un tercero podría agotarlo y demorar al dueño. Revisar antes de publicar.
- **Metadatos:** la recodificación ocurre en el navegador del dueño y el servidor no la comprueba. Se acepta porque solo él sube.
- **Archivos sin uso:** una subida abandonada ocupa espacio. Se puede limpiar después.
- **Foto que fue pública:** puede seguir en caché, límite ya documentado.

## Preguntas abiertas

Ninguna impide seguir.

- [ ] ¿8 fotos por producto alcanzan?
- [ ] ¿Se acepta un precio de 0 pesos al publicar? La especificación lo permite.
- [ ] Elegir la estrategia de entrega antes de implementar.
