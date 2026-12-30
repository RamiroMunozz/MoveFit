# Diseño: persistencia del catálogo

## Enfoque técnico

Un adaptador de Supabase implementa el puerto `CatalogRepository` existente con la clave publicable. Postgres decide qué es público: los permisos por columna ocultan el stock y la seguridad por filas (RLS) oculta todo lo no publicado. El adaptador sigue construyendo los productos con `createProduct`.

Un único escritor en TypeScript almacena los datos ficticios, de prueba y demo mediante una conexión directa a la base de datos Postgres local, en una sola transacción. Cada fila almacenada indica de dónde proviene (`origin`), lo que gobierna el aviso, la eliminación de la demo y la guarda que impide que las pruebas borren una demo cargada.

Todo lo de aquí es de uso local. El hosting es la última etapa de la hoja de ruta (7), así que los temas de alojamiento aparecen solo como [notas](#notas-para-etapas-posteriores).

**Evidencia.** *Documentación* significa `node_modules/next/dist/docs/app/` de Next.js 16.5.3 instalado. *Código fuente* significa el código de los paquetes instalados. *Exploración* significa las fuentes enumeradas en `explore.md`. No se ejecutó nada y no había acceso web. El comportamiento de Supabase, PostgREST, Storage y Postgres marcado **[V#]** debe [verificarse en apply](#verificaciones-a-ejecutar-en-apply).

### Regla de idioma

Los textos del proyecto se escriben en español. Los nombres ya existentes en inglés (código, tablas, columnas, comandos) se mantienen. Los nombres nuevos propios se escriben en español, en ASCII (sin acentos ni ñ), con snake_case en SQL y el estilo de mayúsculas existente en el resto; se conservan los nombres que exige el framework (`error.tsx`, `route.ts`, `page.tsx`). Si se amplía un tipo existente en inglés, solo el campo nuevo va en español. El [glosario de nombres](#glosario-de-nombres-nuevos) fija las equivalencias.

### Decisiones de un vistazo

| # | Pregunta | Respuesta |
|---|---|---|
| 1 | Esquema | Cinco tablas al final; opciones y valores son `text[]`; los ids de variante son `uuid` |
| 2 | Stock oculto y borradores | Permisos por columna solo para `anon`, RLS, una función auxiliar privada |
| 3 | Borradores | Solo se exige el nombre; un check y un trigger diferido protegen la publicación |
| 4 | Subcategorías | `/categorias/<categoria>/<subcategoria>`; categoría superior equivocada da 404 |
| 5 | Imágenes | Bucket privado, servidas por la aplicación en `/imagenes/...` |
| 6 | Aviso | Derivado de las filas demo visibles a través del puerto |
| 7 | Aislamiento de pruebas | Una base de datos; las pruebas se niegan a correr sobre datos demo o ingresados a mano |
| 8 | Demo | Archivo JSON en `/demo/`; una carga reemplaza la demo anterior y los datos ficticios |
| 9 | Fallo | 500 con una página en español; nunca 404, nunca datos de muestra |
| 10 | Pruebas | Una suite de contrato, dos adaptadores; `npm run test:db` necesita Docker |
| 11 | Etapa 5 | Agrega una verificación de rol, permisos y políticas; sin cambios de tablas |

## Decisiones de arquitectura

### Decisión 1: Esquema

**Elección**: tablas pequeñas, con las reglas expresadas como restricciones. Los números de porción indican cuándo llega cada parte.

| Tabla | Columnas | Porción |
|---|---|---|
| `categories` | `id uuid`, `slug`, `name`, `position`, `origin` | 1 |
| | `padre_id`, `padre_es_principal`, `es_principal` | 4 |
| `products` | `id uuid`, `slug` null, `name`, `description` por defecto `''`, `category_id` null, `status`, `option_names text[]`, `position`, `origin` | 1 |
| | `marca_id` null | 3 |
| | `subcategoria_id` null, `categoria_es_principal` | 4 |
| `variants` | `id uuid`, `product_id`, `option_values text[]`, `price_centavos numeric`, `stock numeric`, `in_stock` generada, `is_active`, `position` | 1 |
| `marcas` | `id uuid`, `nombre`, `origen` | 3 |
| `imagenes_producto` | `id uuid`, `producto_id`, `ruta`, `texto_alternativo` null, `posicion` | 5 |

Restricciones:

| Regla | Cómo se exige |
|---|---|
| El estado es borrador, publicado o archivado (`draft`, `published`, `archived`) | `check` sobre `text` |
| El origen es `store`, `sample` o `demo`; por defecto `store` | `check` sobre `text` |
| Precio entero, no negativo y dentro del rango seguro de JavaScript | `numeric not null check (price_centavos = trunc(price_centavos) and price_centavos between 0 and 9007199254740991)` |
| Stock entero y no negativo | `numeric not null default 0 check (stock = trunc(stock) and stock between 0 and 1000000)` |
| Disponibilidad | `in_stock boolean generated always as (stock > 0) stored` |
| De cero a dos opciones, de una dimensión, sin nulos ni texto vacío | `check` en cada arreglo |
| Las variantes activas no repiten una combinación; sin opciones significa una variante activa | Índice único parcial sobre `(product_id, option_values) where is_active` |
| Formato del slug, cuando existe | `check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')` |
| El slug del producto es único | `unique`; varios borradores pueden no tener ninguno |
| El nombre de la marca es único, sin distinguir mayúsculas | Índice único sobre `lower(nombre)` |

**Por qué `numeric`**: escribir `100.5` en una columna integer lo redondea antes de que corra cualquier check, así que la fracción se almacenaría como otro valor. Un `numeric` sin restricciones conserva la fracción y el check la rechaza. Los límites superiores también rechazan `NaN` e infinito.

**Efecto en quienes leen**: la API devuelve `numeric` como número JSON **[V1]**, así que el tipo de fila del adaptador sigue siendo `price_centavos: number` y `centavos()` lo vuelve a validar. El cliente local `postgres` devuelve `numeric` como texto, así que las herramientas y las pruebas lo convierten antes de comparar.

**Las posiciones** son enteros simples y no necesitan ser únicas, así que reordenar nunca choca con una restricción. Las lecturas ordenan por `position, id`, que siempre es determinista.

**Los ids de variante** provienen de `gen_random_uuid()` o del cargador. Hoy el catálogo de muestra usa ids de texto legibles, así que la porción 2 los reemplaza por UUID fijos en los datos de muestra y en las pruebas e2e. Las variantes se desactivan, no se eliminan. Eliminar un producto borra en cascada sus variantes y filas de imagen; solo las herramientas locales hacen eso.

**Las tres categorías principales** las inserta la migración base, así que toda base de datos las tiene, con origen `store`. El escritor inserta las que falten, con los nombres y posiciones del catálogo de muestra, y deja las existentes sin cambios. Una prueba de base de datos verifica que la migración y el catálogo de muestra coincidan. Nada salvo una ejecución de pruebas elimina una categoría principal.

**Alternativas consideradas**

- Tablas normalizadas de opciones y valores: más uniones y políticas, sin beneficio hasta que las imágenes dependan de un color.
- Enums de Postgres: agregar un valor exige una migración.
- Ids de variante de texto, para no tocar las pruebas e2e: el panel tendría que inventarlos.
- Posiciones únicas: intercambiar dos productos necesitaría una restricción diferida.

### Decisión 2: Permisos y seguridad por filas

**Elección**: revocar todo y luego conceder columnas nombradas a `anon`. `authenticated` y `service_role` no reciben nada sobre las tablas del catálogo en este cambio.

```sql
create schema private;
revoke all on schema private from public;
grant usage on schema private to anon;

-- La única definición de "los visitantes pueden ver este producto".
create function private.is_visible(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.products p
    where p.id = target and p.status = 'published'
      and exists (select 1 from public.variants v
                  where v.product_id = p.id and v.is_active)
  )
$$;
revoke all on function private.is_visible(uuid) from public;
grant execute on function private.is_visible(uuid) to anon;

revoke all on public.categories, public.products, public.variants
  from public, anon, authenticated, service_role;
alter table public.categories enable row level security;
alter table public.products  enable row level security;
alter table public.variants  enable row level security;

grant select (id, slug, name, position) on public.categories to anon;
grant select (id, slug, name, description, category_id, option_names, position, origin)
  on public.products to anon;
grant select (id, product_id, option_values, price_centavos, in_stock, position)
  on public.variants to anon;

create policy "visitors read categories" on public.categories
  for select to anon using (true);
create policy "visitors read visible products" on public.products
  for select to anon using (private.is_visible(id));
create policy "visitors read active variants" on public.variants
  for select to anon using (is_active and private.is_visible(product_id));
```

Las porciones posteriores siguen el mismo patrón:

| Porción | Permiso para `anon` | Política |
|---|---|---|
| 3 | `marcas (id, nombre)`, `products (marca_id)` | Una marca es visible si la usa un producto visible |
| 4 | `categories (padre_id, es_principal)`, `products (subcategoria_id, categoria_es_principal)` | Sin cambios |
| 5 | `imagenes_producto (id, producto_id, ruta, texto_alternativo, posicion)` | `private.is_visible(producto_id)` |

**Sin recursión**: las políticas nunca consultan directamente las tablas de las otras. El helper pertenece al rol de la migración, que es dueño de las tablas, así que RLS no se aplica dentro de él **[V2]**. La política de marcas lee `products`, cuya política solo llama al helper.

**Exposición del helper**: `private` no está entre los esquemas que la API expone, así que no se puede llamar como RPC **[V2]**. Tiene `search_path` vacío, usa nombres calificados y solo devuelve un booleano sobre un id que quien llama ya conoce.

**El stock** no tiene permiso, así que seleccionar, filtrar y ordenar por él están denegados. `select=*` también se deniega, así que el adaptador nombra sus columnas. Si Postgres exige un permiso de columna sobre `is_active` porque la política la menciona **[V2]**, concederlo: los visitantes solo ven filas donde es verdadera.

**Storage** (porción 5): el bucket `imagenes-producto` es privado, limitado a 5 MB y a JPEG, PNG y WebP. SVG queda excluido.

```sql
create policy "visitantes leen imagenes de productos visibles" on storage.objects
  for select to anon using (
    bucket_id = 'imagenes-producto' and exists (
      select 1 from public.imagenes_producto i where i.ruta = storage.objects.name
    )
  );
```

La subconsulta se ejecuta bajo la RLS del propio visitante, así que la imagen de un borrador no coincide con nada. No hay políticas de inserción, actualización ni eliminación.

**Guarda estructural**: una prueba de base de datos lee los catálogos del sistema. Falla si alguna tabla de `public` carece de RLS, o si los privilegios de `anon` difieren de una lista explícita. Un revoke olvidado en una migración posterior se detecta allí.

**Alternativas consideradas**

- Vistas "definer": el filtrado viviría en la vista, eludiendo RLS (*exploración*).
- Una tabla de stock separada con un trigger: más piezas móviles para el mismo resultado.
- Políticas que se consultan entre sí: recursión infinita.
- Verificar las variantes activas solo en el adaptador: la API revelaría el producto.
- Conceder lecturas a `authenticated` ahora: en la etapa 5 cualquier cuenta con sesión iniciada las heredaría.

### Decisión 3: Borradores, publicación y productos mal formados

**Un borrador solo necesita un nombre.** El estado, la posición y el origen tienen valores del escritor o por defecto. El slug, la descripción, la categoría, la subcategoría, la marca, las opciones, las variantes y las imágenes pueden faltar.

La publicación se protege por capas:

| Capa | Comportamiento |
|---|---|
| `check` en `products` | Un producto publicado debe tener slug, categoría y una descripción no vacía |
| Trigger de restricción diferido en `products` y `variants` | Al confirmar, cada variante **activa** de un producto **publicado** tiene un valor por opción; si no, la escritura falla |
| `private.is_visible` | Un producto publicado sin variantes activas se almacena pero queda oculto, como exige la especificación |
| `createProduct` en el adaptador | Última defensa contra datos que la base de datos no detectó |

El trigger es diferido para que una opción y sus variantes puedan cambiar en una transacción. Ignora las variantes inactivas, así que las variantes viejas pueden conservar su forma e id anteriores cuando se agrega una opción. Su función vive en `private` como `security definer` con `search_path` vacío, para que el resultado no dependa de quién escribe.

**Un producto mal formado no rompe el listado.** Cuando `createProduct` rechaza una fila:

- Los listados omiten ese producto y lo informan en el log del servidor con su slug.
- La página propia del producto falla con 500. Un 404 afirmaría que no existe.

El adaptador recibe un callback `onInvalidProduct(slug, error)` que por defecto es `console.error`, para que las pruebas puedan observarlo. El adaptador en memoria sigue fallando al crearse, porque sus datos son código versionado.

**Alternativas consideradas**: hacer fallar todo el listado (una fila mala cierra la tienda); omitir en silencio (oculta una falla); rechazar la publicación sin una variante activa (contradice la especificación, que define ese estado como oculto).

### Decisión 4: Subcategorías

**Elección**: un producto guarda su categoría principal y, opcionalmente, una subcategoría. Las claves foráneas compuestas hacen cumplir las reglas sin triggers.

```sql
alter table public.categories
  add column padre_id uuid,
  add column padre_es_principal boolean not null default true check (padre_es_principal),
  add column es_principal boolean generated always as (padre_id is null) stored,
  add unique (id, es_principal),
  add unique (id, padre_id),
  -- La categoría superior debe ser a su vez principal: un solo nivel.
  add constraint categorias_un_nivel foreign key (padre_id, padre_es_principal)
    references public.categories (id, es_principal);

alter table public.products
  drop constraint products_category, -- porción 1; se reemplaza abajo
  add column subcategoria_id uuid,
  add column categoria_es_principal boolean not null default true check (categoria_es_principal),
  add constraint products_categoria_principal foreign key (category_id, categoria_es_principal)
    references public.categories (id, es_principal),
  add constraint products_subcategoria foreign key (subcategoria_id, category_id)
    references public.categories (id, padre_id),
  add check (subcategoria_id is null or category_id is not null);
```

Postgres omite una clave foránea compuesta cuando una de sus columnas es nula, y eso es lo que hace opcionales a la categoría superior y a la subcategoría. Si una columna generada no puede referenciarse así **[V7]**, un trigger reemplaza a `es_principal`.

Quedan dos claves foráneas de `products` a `categories`, así que una lectura incrustada es ambigua sin una indicación. El adaptador siempre nombra la restricción: `category:categories!products_categoria_principal(...)` y `subcategoria:categories!products_subcategoria(...)`.

| Tema | Regla |
|---|---|
| URL | `/categorias/indumentaria` y `/categorias/indumentaria/mujer` |
| 404 | Categoría o subcategoría desconocida; una subcategoría bajo la categoría superior equivocada; un slug de subcategoría usado como categoría principal |
| Unicidad del slug | Único entre hermanas: `unique nulls not distinct (padre_id, slug)` reemplaza la restricción de la porción 1. Necesita PostgreSQL 15 o posterior **[V0]** |
| Orden de categorías | `position` entre hermanas |
| Orden de productos | Un único orden global. Una página de categoría o subcategoría es ese orden, filtrado |
| Listado de la categoría superior | Productos cuya categoría coincide, con o sin subcategoría; cada uno aparece una vez |
| Listado de subcategoría | Productos cuya subcategoría coincide |

El puerto devuelve las categorías principales con sus subcategorías anidadas. El filtro recibe `categorySlug` y un `slugSubcategoria` opcional, así que no se puede pedir una subcategoría sin su categoría superior.

La navegación muestra las tres categorías principales, más las subcategorías de la actual. Una página de subcategoría se titula `Mujer - Indumentaria | MoveFit`. Su encabezado es el nombre de la subcategoría, y la navegación marca y enlaza la categoría superior. La página de inicio muestra solo las categorías principales. Una página de producto muestra y enlaza su categoría y, cuando la tiene, su subcategoría; sin ella no muestra ninguna etiqueta vacía.

**Alternativas consideradas**

- URL planas (`/categorias/mujer`): los slugs tendrían que ser únicos en todo el sitio, y la URL no mostraría la categoría superior.
- Un único `category_id` que apunte al nivel más profundo: cada listado de categoría superior debe resolver los descendientes, y una discrepancia entre categoría y subcategoría no puede expresarse ni probarse.
- Ordenar una página de categoría superior por subcategoría: el dueño no podría destacar un producto.

### Decisión 5: Imágenes

**Elección**: un bucket privado y un pequeño route handler, `src/app/imagenes/[...ruta]/route.ts`. Lee el archivo a través de Storage con la clave publicable, así que la política de la Decisión 2 se aplica a cada imagen.

```text
<Image src="/imagenes/demo/<hash>.webp"> -> /_next/image -> /imagenes/... -> Storage (RLS)
```

Esto resuelve tres problemas a la vez:

- **Las fotos de borradores siguen siendo privadas.** Un bucket público sirve cualquier objeto por URL, sea cual sea el estado del producto (*exploración*).
- **`next/image` funciona en local sin configuración.** El optimizador rechaza por defecto las IP privadas de origen, pero resuelve las URL relativas a través del manejador de solicitudes de la propia aplicación (*código fuente*: `server/image-optimizer.js`, `fetchInternalImage`) **[V8]**.
- **La compilación no necesita ningún valor env**, y `next.config.ts` no cambia.

| Tema | Regla |
|---|---|
| Ruta | `<origin>/<sha256>.<ext>`, verificada por la base de datos y por la ruta: `^(store\|sample\|demo)/[0-9a-f]{64}\.(jpg\|png\|webp)$` |
| Nombres | El SHA-256 del contenido del archivo, para todos los orígenes. Los archivos de muestra se versionan con su hash como nombre, y una prueba verifica que coincida |
| Respuesta | Tipo de contenido almacenado, `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=3600` |
| No almacenada o no visible | 404, sin decir cuál |
| Fallo de Storage | 500 |
| Texto alternativo | `<producto>: <texto_alternativo>` cuando `texto_alternativo` está definido; si no, `<producto>, imagen 2 de 3` |
| Sin imágenes | El marcador de posición actual, con su texto actual |

**Un registro cuyo archivo falta** deja la página intacta. La solicitud de la imagen devuelve 404 y el navegador muestra el texto alternativo dentro del área de imagen, que tiene una forma fija. No necesita código de cliente. El cargador verifica los archivos antes de escribir, así que solo debería ocurrir si alguien borra un archivo.

**Límites a documentar**: una imagen que fue pública puede seguir siendo accesible en una URL conocida después de archivar su producto, de dos maneras.

- El optimizador guarda resultados en caché al menos cuatro horas y no puede invalidarlos (*documentación*: `components/image.md`, `minimumCacheTTL`).
- Cualquiera que pueda leer un objeto quizá pueda crear para él una URL firmada con la clave publicable, con el vencimiento que elija **[V8]**.

Ninguna de las dos URL se puede adivinar, y ninguna llega a la imagen de un producto que nunca se publicó.

**Galería**: sigue al selector de variantes, con enlaces y sin componente de cliente. `?imagen=3` selecciona una imagen. Cada control se llama "Imagen 3 de 3" y el seleccionado tiene `aria-current="true"`. Los enlaces usan `replace`, `scroll={false}` y `prefetch={false}`. Los enlaces de imagen conservan `variante`, y los de opción conservan `imagen`, mediante un único helper `hrefProducto`. Un `imagen` ausente, no válido o repetido muestra la primera imagen. Con una sola imagen no hay controles.

**Alternativa si falla [V8]**: un bucket público con nombres por hash, igualmente detrás de la ruta, con el límite documentado como permite la especificación.

**Alternativas consideradas**

- URL firmadas: cambian en cada solicitud, lo que anula la caché de imágenes, y siguen apuntando a una IP privada.
- `dangerouslyAllowLocalIP`: Next.js lo documenta como un riesgo de SSRF.
- `unoptimized`: fotos a tamaño completo en los teléfonos, y los borradores igual necesitarían un bucket privado.
- Un carrusel del lado del cliente: más código, y falla sin JavaScript.

### Decisión 6: El aviso sale de los datos

**Elección**: el puerto incorpora `esDemo(): Promise<boolean>`, verdadero cuando al menos un producto **visible** tiene origen `demo`.

| Catálogo | Aviso |
|---|---|
| Cualquier producto demo visible, solo o junto a otros | "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados." |
| Cualquier otro caso, incluido un catálogo vacío | "Catálogo de muestra: los productos y precios son ejemplos." |

`src/app/(catalog)/layout.tsx` pasa a ser async y elige el texto. No hay una marca aparte que se pueda olvidar: eliminar las filas demo cambia el aviso en la siguiente solicitud. `origin` nunca se convierte en un campo de `Product`, así que los componentes no pueden depender de él.

Un layout sigue montado durante la navegación en el cliente, así que una pestaña abierta antes de una carga puede mostrar el aviso viejo. **Recargar la página después de cargar o eliminar la demo, y antes de una captura.**

**Alternativas consideradas**: una variable env (queda desactualizada); una fila de configuración (hay que mantenerla sincronizada); un `origin` en cada producto público (filtra un hecho de almacenamiento al modelo de dominio).

### Decisión 7: Una base de datos, protegida por una guarda

**Elección**: las pruebas de base de datos y e2e usan el mismo entorno local que el desarrollo. Antes de tocar nada, verifican de quién son los datos.

| Lo que encuentran `test:db` o `test:e2e` | Comportamiento |
|---|---|
| Algún producto, marca o subcategoría `store` | **Detenerse y no cambiar nada.** El mensaje indica que se encontraron datos ingresados a mano, enumera hasta cinco nombres e indica conservarlos y no ejecutar las pruebas en esta base de datos. Nunca sugiere un reinicio |
| En otro caso, algún producto `demo` | **Detenerse y no cambiar nada.** El mensaje indica ejecutar `demo:remove`, luego las pruebas y después `demo:load` |
| Ninguno | Vaciar todo el catálogo, ejecutar y luego restaurar el catálogo ficticio |

La guarda ignora las categorías principales, porque toda base de datos las tiene. El vaciado también las elimina, ya que la suite de contrato necesita las suyas. La restauración devuelve las tres con sus nombres y posiciones.

Una demo se reproduce a partir de su archivo, así que eliminarla no pierde nada. **Las ediciones a mano en filas `sample` o `demo` son descartables**: cualquier carga, eliminación o ejecución de pruebas puede descartarlas. Los datos que valga la pena conservar deben tener origen `store`, que es el valor por defecto de una fila agregada a mano.

Las filas de prueba de origen `store` tienen nombres que empiezan con "Test fixture". Si una ejecución interrumpida deja algunas, los nombres enumerados las identifican, y `db:reset` con su opción de confirmación las borra.

**`db:reset` también está protegido**, porque borra todo:

| Estado | Sin la opción | Con `-- --borrar-datos-store` |
|---|---|---|
| Sin producto, marca ni subcategoría `store` | Reinicia | Reinicia |
| Existen filas `store` | Se niega, enumera hasta cinco nombres, termina con estado distinto de cero | Reinicia |
| Las tablas del catálogo no existen | Reinicia: no hay nada que perder | Reinicia |
| Base de datos inalcanzable, o la verificación falla por otro motivo | Se niega, indica que no se pudo descartar que haya datos ingresados a mano, termina con estado distinto de cero | Omite la verificación y deja que la CLI informe su propio resultado |

La verificación de solo local se aplica en todos los casos. Ejecutar directamente la CLI de Supabase elude esta guarda, y el README lo dice.

| Alternativa | Por qué no |
|---|---|
| Un segundo entorno de Supabase | Duplica contenedores y memoria en una máquina limitada, y duplica configuración y puertos |
| Una base de datos separada en el mismo Postgres | Los servicios de API y Storage están ligados a una sola base de datos |
| Un esquema separado | Las migraciones, políticas y permisos necesitarían un parámetro de esquema |
| Recargar sin guarda | Una ejecución de pruebas borraría en silencio la demo justo antes de una captura |

Los archivos de prueba se ejecutan de a uno (`fileParallelism: false`), y Playwright sigue con un solo worker.

### Decisión 8: Escritor y cargador de la demo

**Elección**: `scripts/catalog/` contiene las herramientas locales, que se ejecutan con `tsx`. Se conectan directamente a Postgres con el paquete `postgres`, porque supabase-js no puede agrupar varias escrituras en una transacción.

**Archivo**: `demo/catalogo.json`, con fotos en `demo/imagenes/`. `/demo/` queda ignorado por git antes de crear cualquier archivo. El ejemplo versionado está en `scripts/catalog/ejemplo-demo/`.

```json
{
  "versionFormato": 1,
  "stockProvisorio": 10,
  "subcategorias": [
    { "categoria": "indumentaria", "slug": "mujer", "nombre": "Mujer" }
  ],
  "productos": [
    {
      "slug": "remera-ejemplo",
      "nombre": "Remera de ejemplo",
      "marca": "Marca Ejemplo",
      "categoria": "indumentaria",
      "subcategoria": "mujer",
      "descripcion": "Remera lisa de ejemplo.",
      "opciones": ["Color"],
      "variantes": [{ "valores": ["Negro"], "precioArs": 10000 }],
      "imagenes": [{ "archivo": "remera.png", "textoAlternativo": "vista de frente" }]
    }
  ]
}
```

- `stockProvisorio` es el único stock del formato y se aplica a todas las variantes. Las claves desconocidas se rechazan, así que nadie puede ingresar una cantidad de stock como si fuera real.
- `precioArs` es un número entero de pesos, como en el origen. El cargador lo multiplica por 100.
- `marca`, `subcategoria`, `opciones` e `imagenes` se pueden omitir. El orden de los arreglos es el orden de presentación.

**Secuencia de carga**

1. Rechazar un destino no local y luego verificar que la base de datos, la API y Storage respondan.
2. Validar todo: forma (Zod), luego slugs, referencias de categoría, reglas de `createProduct`, afirmaciones prohibidas en las descripciones y que cada foto exista, pese como máximo 5 MB y tenga el contenido que indica su extensión. Informar cada problema con su ubicación, por ejemplo `productos[4].variantes[1].precioArs`.
3. Negarse si un producto `store` ya usa un slug de producto. Las marcas y subcategorías nunca son conflictos, porque se reutilizan.
4. Subir las fotos que todavía no estén almacenadas. Los nombres son hashes del contenido, así que un objeto existente ya es correcto.
5. En una transacción:
   - eliminar los productos `sample` y `demo`, con sus variantes y filas de imagen;
   - eliminar las marcas y subcategorías `sample` y `demo` que no use ningún producto restante;
   - insertar las filas del archivo, reutilizando una marca almacenada con el mismo `lower(nombre)` y una subcategoría almacenada con la misma categoría superior y slug.
6. Después de confirmar, eliminar los objetos `demo/` que no use ninguna fila.

**Marcas y subcategorías compartidas**: una que use un producto `store` sobrevive a una carga o eliminación exactamente como estaba, incluidos su nombre, posición y origen. La siguiente carga la reutiliza sin cambiarla. Si el archivo le da otro nombre o posición, la carga tiene éxito y advierte que se conservó la almacenada.

Si falla el paso 4 o 5, la transacción se revierte, los objetos subidos en esta ejecución se eliminan y el catálogo anterior queda intacto. Si solo falla el paso 6, el catálogo es correcto y el comando termina con estado distinto de cero. Los visitantes no pueden leer los objetos sin usar, y la siguiente ejecución los elimina.

**La vista demo muestra solo productos demo** (un supuesto de trabajo). Una carga elimina los productos ficticios, y `npm run db:seed` los restaura después de `demo:remove`. `db:seed` se niega a ejecutarse mientras existan productos demo, así que ambos nunca se mezclan. Ningún comando del cargador ni de eliminación borra una fila `store`; si existen productos `store`, la carga advierte que también serán visibles.

**`db:seed` reemplaza solo los datos `sample`.** Elimina los productos `sample`, luego las marcas y subcategorías `sample` que no use ningún producto restante e inserta el catálogo ficticio con las mismas reglas de reutilización y de slugs.

**Después de una carga, los productos demo son iguales al archivo.** Los productos quitados del archivo desaparecen. Los ids de producto y de variante se derivan del origen, el slug y los valores de opción, así que recargar un archivo sin editar da los mismos ids, URL y orden.

**La eliminación** borra los productos demo, luego las marcas y subcategorías demo que no use ningún producto restante y después los objetos `demo/`. Una marca o subcategoría que otro producto todavía usa queda sin cambios. Cuando no hay nada que eliminar, tiene éxito. Nunca toca el archivo local ni las fotos.

**Solo local**: `SUPABASE_URL` y `SUPABASE_DB_URL` deben tener ambas el host `127.0.0.1`, `localhost` o `[::1]`, y la URL de la base de datos no debe tener cadena de consulta, porque podría redirigir la conexión. No hay una opción para saltárselo.

**Entorno detenido**: `db:seed`, `demo:load` y `demo:remove` ejecutan antes que nada la misma verificación de disponibilidad que las pruebas. Terminan con estado distinto de cero y el mismo mensaje. Dentro de `db:reset`, el paso de seed espera hasta 60 segundos, porque los servicios todavía pueden estar reiniciándose **[V0]**.

**Las afirmaciones prohibidas** son una lista breve y versionada de términos en español, que se buscan en las descripciones. Atrapa descuidos; la revisión manual de la especificación sigue siendo obligatoria.

**Alternativas consideradas**

- Una función SQL llamada a través de la API: el código de la demo viviría en el esquema para siempre.
- `supabase/seed.sql` para los datos ficticios: duplicaría el catálogo de muestra en TypeScript y divergiría. El seed SQL está deshabilitado.
- YAML, CSV o un archivo TypeScript: un parser nuevo, sin anidamiento, o datos ejecutables.
- Actualizar filas en el lugar: más código que reemplazarlas, con el mismo resultado.

### Decisión 9: Composición, configuración y fallos

```ts
// src/composition/catalog.ts
let catalog: CatalogRepository | undefined;

export async function getCatalog(): Promise<CatalogRepository> {
  await connection(); // Precios y stock nunca deben quedar fijos al compilar.
  return (catalog ??= createSupabaseCatalog(
    createSupabaseClient(readSupabaseConfig(process.env)),
  ));
}
```

La configuración se lee en la primera solicitud, nunca al importar, así que la compilación no necesita ninguna. La porción 5 agrega `obtenerAlmacenImagenes()` de la misma manera.

| Variable | Archivo | La usa |
|---|---|---|
| `SUPABASE_URL` | `.env.local` | La aplicación y las herramientas |
| `SUPABASE_PUBLISHABLE_KEY` | `.env.local` | La aplicación y las pruebas de acceso |
| `SUPABASE_SECRET_KEY` | `.env.tools.local` | Las herramientas y las pruebas, solo para Storage |
| `SUPABASE_DB_URL` | `.env.tools.local` | Las herramientas y las pruebas |

Dos archivos mantienen el secreto fuera del proceso de la aplicación: Next.js carga `.env.local`, no `.env.tools.local`. El usuario crea ambos archivos y un `.env.example` con los cuatro nombres y sin valores secretos. Ninguna variable tiene el prefijo `NEXT_PUBLIC_`.

`readSupabaseConfig` nombra una variable faltante sin imprimir ningún valor, y rechaza una clave publicable que empiece con `sb_secret_`. El cliente usa `persistSession: false` y un `fetch` propio que agrega `cache: "no-store"` y `AbortSignal.timeout(5000)`. Next.js documenta que `no-store` obtiene los datos en cada solicitud (*documentación*: `functions/fetch.md`). Una prueba unitaria pasa un `fetch` que registra las llamadas y verifica que las de base de datos y las de Storage lo usen **[V4]**.

| Situación | Respuesta |
|---|---|
| Configuración ausente, base de datos inalcanzable, tiempo de espera agotado, error de la API | 500, `src/app/error.tsx` |
| Producto, categoría o subcategoría desconocidos u ocultos | 404, `not-found.tsx` |
| Categoría sin productos | 200 con el mensaje vacío |

supabase-js devuelve los errores en vez de lanzarlos (*exploración*), así que un helper `unwrap` lanza en cada consulta.

Hay **un solo** archivo de error, `src/app/error.tsx`. Un archivo de error no envuelve el layout de su propio segmento (*documentación*: `file-conventions/error.md`), y el layout del catálogo ahora lee datos. El archivo de nivel raíz cubre la página de inicio, ese layout y todas las páginas. Es un componente de cliente, muestra texto neutro en español con "Reintentar" (`retry()`) y nunca muestra `error.message`. El *código fuente* sugiere que un error de renderizado fija el estado 500; **V5** lo confirmó: el estado es 500, pero Next.js dibuja el texto con JavaScript, así que sin él la página se ve en blanco. El usuario aceptó ese límite el 2026-12-29 y la especificación lo permite: exige que coincidan una caída y un navegador sin JavaScript, y evitarlo requiere rediseñar el manejo de errores.

**Alternativas consideradas**: recurrir a los datos de muestra (oculta una caída detrás de precios inventados); validar los valores env al importar (rompe la compilación); elegir la fuente con una variable env (un valor erróneo mostraría productos ficticios).

### Decisión 10: Cambios en el dominio y en el puerto

```ts
// product.ts
export interface Category { readonly slug: string; readonly name: string }
export interface CategoriaPrincipal extends Category {   // porción 4
  readonly subcategorias: readonly Category[];
}
export interface ImagenProducto {                        // porción 5
  readonly ruta: string;
  readonly textoAlternativo: string | null;
}
export interface Product {
  // campos existentes, más:
  readonly marca: string | null;                         // porción 3
  readonly subcategoria: Category | null;                // porción 4
  readonly imagenes: readonly ImagenProducto[];          // porción 5
}

// record.ts
export interface ProductRecord {
  // campos existentes, más:
  readonly marca: string | null;                         // porción 3
  readonly slugSubcategoria: string | null;              // porción 4
  readonly imagenes: readonly ImagenProducto[];          // porción 5
}
export type DataOrigin = "store" | "sample" | "demo";
export interface CatalogSeed {
  readonly origin: DataOrigin;                           // porción 2
  readonly categories: readonly CategoriaPrincipal[];
  readonly products: readonly ProductRecord[];
}

// repository.ts
export interface CatalogRepository {
  listCategories(): Promise<readonly CategoriaPrincipal[]>;
  listProducts(filter?: {                                // porción 4
    readonly categorySlug: string;
    readonly slugSubcategoria?: string;
  }): Promise<readonly Product[]>;
  getProductBySlug(slug: string): Promise<Product | null>;
  esDemo(): Promise<boolean>;                            // porción 6
}
export interface AlmacenImagenes {                       // porción 5
  /** Null cuando la imagen no está almacenada o no es visible. */
  leer(ruta: string): Promise<{ contenido: Blob; tipoContenido: string } | null>;
}
```

Hasta la porción 4, `categorySlug` sigue siendo opcional como hoy, así que la porción 2 ejecuta la suite de contrato sin cambios. Volverlo obligatorio rompe el helper `slugs(categorySlug?)` de la suite, que pasa `{ categorySlug: undefined }`. La porción 4 cambia ese helper para que no pase filtro cuando no hay slug; sus aserciones quedan igual.

El dominio no importa nada nuevo. `publishProduct` se mantiene para el adaptador en memoria y para validar el archivo demo. El adaptador de Supabase nunca ve el stock, así que convierte `in_stock` en `availability` y llama a `createProduct`.

## Glosario de nombres nuevos

Nombres de lo que todavía no se construyó, con su equivalencia respecto del diseño anterior en inglés.

| Anterior | Nuevo |
|---|---|
| `brands` (tabla: `id`, `name`, `origin`) | `marcas` (`id`, `nombre`, `origen`) |
| `product_images` (tabla: `product_id`, `path`, `alt`, `position`) | `imagenes_producto` (`producto_id`, `ruta`, `texto_alternativo`, `posicion`) |
| `brand_id`, `subcategory_id`, `parent_id` | `marca_id`, `subcategoria_id`, `padre_id` |
| `parent_is_top`, `is_top`, `category_is_top` | `padre_es_principal`, `es_principal`, `categoria_es_principal` |
| `categories_one_level`, `products_top_category`, `products_subcategory` | `categorias_un_nivel`, `products_categoria_principal`, `products_subcategoria` |
| Bucket `product-images`; política "visitors read images of visible products" | `imagenes-producto`; "visitantes leen imagenes de productos visibles" |
| `TopCategory`, `subcategories` | `CategoriaPrincipal`, `subcategorias` |
| `ProductImage` (`path`, `alt`) | `ImagenProducto` (`ruta`, `textoAlternativo`) |
| `brand`, `subcategory`, `images`, `subcategorySlug` (campos) | `marca`, `subcategoria`, `imagenes`, `slugSubcategoria` |
| `ProductImageStore.read` (`body`, `contentType`) | `AlmacenImagenes.leer` (`contenido`, `tipoContenido`) |
| `getImageStore`, `isDemo`, `productHref` | `obtenerAlmacenImagenes`, `esDemo`, `hrefProducto` |
| `--delete-store-data` | `--borrar-datos-store` |
| `categorias/[slug]/[subcategory]`, `imagenes/[...path]` | `categorias/[slug]/[subcategoria]`, `imagenes/[...ruta]` |
| `image-store.ts`, `product-gallery.tsx`, `product-href.ts` | `almacen-imagenes.ts`, `galeria-producto.tsx`, `href-producto.ts` |
| `images.ts`, `demo-file.ts` (en `scripts/catalog/`) | `imagenes.ts`, `archivo-demo.ts` |
| `sample-images/`, `demo-example/` | `imagenes-muestra/`, `ejemplo-demo/` |
| `demo/catalog.json`, `demo/images/` | `demo/catalogo.json`, `demo/imagenes/` |
| Migraciones `*_brands.sql`, `*_subcategories.sql`, `*_images.sql` | `*_marcas.sql`, `*_subcategorias.sql`, `*_imagenes.sql` |
| `reset-guard.test.ts`, `demo-file.test.ts`, `images.test.ts` | `guarda-reinicio.test.ts`, `archivo-demo.test.ts`, `imagenes.test.ts` |
| `failure.spec.ts`, `live-data.spec.ts`, `images.spec.ts`, `gallery.spec.ts`, `demo-notice.spec.ts` | `falla.spec.ts`, `datos-en-vivo.spec.ts`, `imagenes.spec.ts`, `galeria.spec.ts`, `aviso-demo.spec.ts` |
| Claves del archivo demo: `formatVersion`, `placeholderStock`, `subcategories`, `products` | `versionFormato`, `stockProvisorio`, `subcategorias`, `productos` |
| `category`, `name`, `brand`, `subcategory`, `description` | `categoria`, `nombre`, `marca`, `subcategoria`, `descripcion` |
| `options`, `variants`, `values`, `priceArs`, `images`, `file`, `alt` | `opciones`, `variantes`, `valores`, `precioArs`, `imagenes`, `archivo`, `textoAlternativo` |

## Flujo de datos

```text
Visitante -> página o layout -> getCatalog() -> adaptador Supabase -> API -> Postgres
                                   |             (clave publicable)    (permisos, RLS)
                                   +-> createProduct -> Product (sin stock)
          -> /_next/image -> /imagenes/... -> almacén de imágenes -> Storage (RLS)

db:seed, demo:load, pruebas -> escritor -> Postgres (una transacción, solo local)
                                       +-> Storage  (clave secreta, solo local)
```

## Comandos

| Comando | Acción | Necesita el entorno |
|---|---|---|
| `npm run db:start` / `db:stop` | Inicia o detiene Supabase local | Docker |
| `npm run db:reset` | Reconstruye desde las migraciones y luego ejecuta `db:seed`. **Borra todo, incluida la demo.** Se niega mientras existan filas `store`, salvo que se ejecute con `-- --borrar-datos-store` | Sí |
| `npm run db:seed` | Carga o restaura el catálogo ficticio; reemplaza solo los datos `sample` | Sí |
| `npm run test:db` | Pruebas de acceso, esquema, contrato, imágenes y demo | Sí |
| `npm run test:e2e` | Prepara los datos ficticios, compila y ejecuta Playwright | Sí |
| `npm run demo:load` | Carga `demo/catalogo.json`; se puede indicar otra ruta después de `--` | Sí |
| `npm run demo:remove` | Elimina todos los datos demo | Sí |
| `npm test`, `lint`, `typecheck`, `build` | Sin cambios | No |

Para mostrar la demo: `demo:load`, abrir el sitio, verificar el aviso y tomar las capturas. Para volver: `demo:remove` y luego `db:seed`.

## Cambios de archivos

| Archivo | Acción | Porción |
|---|---|---|
| `supabase/config.toml` (o el nombre que cree la CLI), `supabase/migrations/*_base.sql` | Crear | 1 |
| `vitest.db.config.mts`, `tests/db/{global-setup,schema.test,access.test}.ts` | Crear | 1 |
| `scripts/catalog/env.ts`, `tests/scripts/env.test.ts` | Crear: variables, verificaciones de solo local y de disponibilidad | 1 |
| `vitest.config.mts` | Modificar: excluir `tests/db/**` | 1 |
| `package.json`, lockfile, `.gitignore` | Modificar | 1, 2, 6 |
| `src/adapters/supabase/{config,client,catalog}.ts`, `tests/adapters/supabase/*.test.ts` | Crear | 2 |
| `scripts/catalog/{store,cli}.ts`, `tests/db/catalog.test.ts` | Crear: escritor, guardas de pruebas y de reinicio, ejecutor del contrato | 2 |
| `src/domain/catalog/record.ts`, `src/adapters/in-memory/sample-catalog.ts` | Modificar: `origin`, ids UUID | 2 |
| `src/composition/catalog.ts` | Modificar | 2, 5 |
| `src/app/error.tsx`, `tests/e2e/{falla,datos-en-vivo}.spec.ts` | Crear | 2 |
| `playwright.config.ts`, `tests/e2e/product.spec.ts` | Modificar | 2 |
| `supabase/migrations/*_marcas.sql` | Crear | 3 |
| `src/domain/catalog/*`, ambos adaptadores, `store.ts`, contrato, datos de muestra | Modificar | 3, 4, 5, 6 |
| `src/app/_components/{product-card,product-detail}.tsx` | Modificar | 3, 4, 5 |
| `supabase/migrations/*_subcategorias.sql` | Crear | 4 |
| `src/app/(catalog)/categorias/[slug]/[subcategoria]/page.tsx` | Crear | 4 |
| `src/app/_components/category-nav.tsx`, página de categoría | Modificar | 4 |
| `supabase/migrations/*_imagenes.sql`, `src/adapters/supabase/almacen-imagenes.ts` | Crear | 5 |
| `src/app/imagenes/[...ruta]/route.ts`, `src/app/_components/{galeria-producto.tsx,href-producto.ts}` | Crear | 5 |
| `src/app/_components/option-selector.tsx`, página de producto | Modificar | 5 |
| `scripts/catalog/imagenes.ts`, `scripts/catalog/imagenes-muestra/*.png`, `tests/db/imagenes.test.ts` | Crear | 5 |
| `scripts/catalog/archivo-demo.ts`, `scripts/catalog/ejemplo-demo/**` | Crear | 6 |
| `tests/scripts/archivo-demo.test.ts`, `tests/db/demo.test.ts` | Crear | 6 |
| `src/app/(catalog)/layout.tsx` | Modificar: aviso | 6 |
| `README.md`, `openspec/config.yaml` | Modificar | Cada porción |

`next.config.ts` no cambia, aunque la propuesta lo esperaba. El seed ficticio es TypeScript más imágenes en `scripts/catalog/`, no SQL en `supabase/`.

**Paquetes nuevos**, con versión fija: `@supabase/supabase-js` (ejecución); `supabase`, `postgres`, `tsx` y `zod` (desarrollo). Zod 4.6.7 ya está en el lockfile como dependencia transitiva de desarrollo.

## Estrategia de pruebas

| Capa | Comando | Demuestra |
|---|---|---|
| Unitaria | `npm test` | Reglas de dominio, errores de configuración, conversión de filas, filas mal formadas, verificación de solo local, validación del archivo demo, contrato sobre el adaptador en memoria |
| Base de datos | `npm run test:db` | Restricciones, permisos, RLS, acceso a Storage, contrato sobre el adaptador de Supabase, cargador |
| Navegador | `npm run test:e2e` | Páginas, 404 y 500, datos en vivo, galería, navegación |

**Siembra del contrato**: el ejecutor de base de datos pasa `create(seed)` vaciando el catálogo, llamando al escritor y devolviendo el adaptador construido con la clave publicable. El ejecutor borra sus datos al final, y el teardown global restaura el catálogo ficticio. La porción 2 no cambia ninguna aserción. Las porciones posteriores agregan casos y claves para ambos adaptadores a la vez.

**Las imágenes del contrato** son solo registros. Los archivos reales los cubren `imagenes.test.ts` y e2e, con las imágenes neutras de muestra.

**Las pruebas de acceso** usan la clave publicable a través de la API, como lo haría un atacante. Cada prueba negativa primero demuestra, con la conexión directa, que la fila oculta existe, de modo que un resultado vacío signifique "denegado" y no "inexistente".

**Entorno detenido**: `global-setup.ts` y la preparación e2e verifican primero la base de datos y la API, y luego terminan con estado distinto de cero con "La base de datos local no está en ejecución. Inicie Docker y ejecute npm run db:start." Nada se omite.

**Las pruebas de fallo** necesitan una aplicación que no pueda alcanzar sus datos. Playwright inicia dos servidores más a partir de la misma compilación: el puerto 3101 apunta a un puerto cerrado, y el 3102 tiene valores de configuración vacíos. Esperan sobre `port`, porque la verificación `url` de Playwright no acepta un 500 (*código fuente*: `playwright/types/test.d.ts`). La compilación pasa del comando de servidor de Playwright al script `test:e2e`, porque los servidores de nivel superior arrancan antes de `globalSetup` (*código fuente*: el comentario de `webServer` en el mismo archivo).

**Las pruebas de la demo** usan el ejemplo versionado y datos ficticios en línea en una carpeta temporal. Nunca leen `/demo/`.

### Orden de RED observado

RED es una aserción fallida, o un módulo faltante en la primera prueba de una unidad. Un entorno detenido no es RED.

| Porción | Orden |
|---|---|
| 1 | Verificación de solo local; cada restricción, incluidos precio y stock fraccionarios; borrador con solo el nombre; publicación incompleta; desajuste de opciones al confirmar; **la tabla existe pero `anon` no puede leerla**; filas publicadas legibles; borrador, archivado, inactiva y todas inactivas ocultos; selección, filtro y orden por stock denegados; toda escritura denegada; lista de privilegios |
| 2 | Errores de configuración; conversión de filas; fila mal formada omitida en listas y lanzada por slug; contrato sobre Supabase; mensajes de la guarda de pruebas para filas demo y store; el seed no toca las filas store y restaura las categorías principales faltantes; seed con el entorno detenido; cada fila de la tabla de `db:reset`; cambio de precio y estado en la siguiente solicitud; 500 en ambos servidores defectuosos; 404 sin cambios |
| 3 | Campo de dominio; contrato; marca duplicada; marca solo de borrador oculta; tarjeta y detalle |
| 4 | Dominio y contrato para las listas de categoría superior e hija; escrituras de profundidad y de categoría equivocada rechazadas; página de subcategoría; categoría superior equivocada 404; navegación; la página de producto muestra y enlaza su subcategoría, y no muestra etiqueta sin ella |
| 5 | Dominio y contrato; registro y archivo de imagen de borrador ocultos; subida y eliminación denegadas; ruta 200 y 404; marcador de posición; la galería conserva la variante; teclado; archivo faltante mantiene la página en 200 con su texto |
| 6 | Cada error de archivo con su ubicación; un archivo no válido no cambia nada; carga; cargar dos veces; un archivo editado quita productos; datos sample reemplazados; seed rechazado sobre una demo; marca y subcategoría compartidas sobreviven a carga, eliminación y segunda carga; carga y eliminación con el entorno detenido; aviso en cada estado |

La decisión de la guarda de reinicio es una función del estado de la base de datos y de la opción, así que sus pruebas nunca ejecutan un reinicio real.

Para las políticas, escribir primero la prueba negativa contra un estado temporalmente permisivo, o pasa sin demostrar nada. Registrar qué pruebas son guardas que pasaron en su primera ejecución.

## Matriz de amenazas

Este cambio agrega páginas, un route handler y scripts locales. Nada de eso clasifica archivos, ejecuta Git ni automatiza pull requests.

| Límite | Aplicabilidad |
|---|---|
| Rutas que parecen documentación | N/A: nada clasifica ni ejecuta archivos; los archivos demo son datos |
| Selección de repositorio Git | N/A: ningún código invoca Git |
| Estado de commit | N/A: los commits son pasos manuales |
| Estado de push | N/A: no hay push autorizado ni automatizado |
| Comandos de PR | N/A: sin automatización de PR |

Límites de entrada relevantes:

| Entrada | Tratamiento |
|---|---|
| `[slug]`, `[subcategoria]` | Coincidencia exacta mediante el constructor de consultas; nunca se concatenan en una cadena de filtro |
| `/imagenes/[...ruta]` | Coincidencia completa con la expresión regular, luego RLS. Sin host ni bucket provistos por el usuario |
| `variante`, `imagen` | Un único valor conocido; si no, el predeterminado |
| `imagenes[].archivo` de la demo | Solo nombre de archivo. Se rechazan separadores y `..`, así que no puede leer fuera de `imagenes/` |
| Destino de las herramientas | Solo hosts locales |
| Subproceso de `db:reset` | Un único comando fijo `supabase db reset` sin texto del usuario. Los argumentos desconocidos se rechazan |
| Página de error | Texto genérico; los detalles van al log del servidor |

## Entrega

Las porciones son commits en `desarrollo`. Son líneas propias, incluidas pruebas y documentación. La fase de tareas hace el pronóstico vinculante.

| Porción | Contenido | Estimación |
|---|---|---|
| 1 | Herramientas, esquema base, pruebas de acceso | 380 |
| 2a | Adaptador, escritor, contrato | 350 |
| 2b | Composición, página de error, preparación e2e, reinicio protegido | 330 |
| 3 | Marca | 180 |
| 4 | Subcategorías | 350 |
| 5a | Almacenamiento de imágenes, adaptador, ruta | 300 |
| 5b | Tarjeta, galería, imágenes de muestra | 230 |
| 6a | Archivo demo, validación y ejemplo | 290 |
| 6b | Carga, eliminación, aviso | 330 |

En la porción 1, `db:reset` es el comando simple de la CLI, porque todavía ninguna herramienta almacena datos. La porción 2b lo reemplaza por el protegido.

El total es de unas 2.740 líneas, por encima de las 1.500-2.150 de la propuesta. Las porciones 2, 5 y 6 superarían cada una las 400 líneas, así que el diseño las divide. **El usuario debe aprobarlo antes de apply.**

## Migración y despliegue

No se migran datos existentes y no se despliega nada. Cada porción agrega una migración hacia adelante, y `db:reset` las aplica todas. La reversión sigue la propuesta: eliminar la demo, revertir los commits en orden inverso y luego reiniciar.

### Notas para etapas posteriores

**La etapa 5 (panel)** puede agregar acceso de escritura solo con una migración:

- Una verificación `private.is_owner()`, permisos para `authenticated` y políticas solo para el dueño, incluido el prefijo `store/` en Storage.
- El sitio público sigue usando la clave publicable sin sesión, así que un dueño con sesión iniciada igual ve lo que ven los visitantes.
- No conceder `delete` sobre `variants`.
- Guardar un producto con sus variantes necesita una transacción, probablemente mediante una función de base de datos.
- Revisar la guarda de pruebas: los datos locales ingresados a mano serán entonces habituales.

**Etapa 7 (hosting)**: revisar la configuración de caché de imágenes, las copias de respaldo, los permisos por defecto en un proyecto alojado y el retiro de los avisos. El aviso de muestra aparece siempre que no haya demo, así que hay que retirarlo antes de que los datos definitivos sean públicos.

La API puede limitar las filas que devuelve **[V3]**. El catálogo actual está muy por debajo del valor documentado por defecto, pero hace falta paginar antes de que se acerque a él.

## Verificaciones a ejecutar en apply

| ID | Porción | Verificación | Si falla |
|---|---|---|---|
| V0 | 1, primero | Docker está en ejecución; la CLI con versión fija se instala con `npm ci`; `start`, `status`, `db reset` y `stop` funcionan; `db reset` actúa solo sobre el entorno local; `stop` conserva los datos. Registrar el nombre del archivo de configuración, los nombres de las claves, la versión de PostgreSQL (15 o posterior), la disponibilidad después de un reinicio, el uso de memoria y qué servicios sin uso se pueden deshabilitar. `git status` no muestra estado local de Supabase: ignorar `supabase/.temp/` y `supabase/.branches/` en el `.gitignore` raíz, más lo que aparezca | Detenerse e informar antes de escribir el esquema |
| V1 | 1 | La API devuelve el precio `numeric` como número JSON | Convertirlo y validarlo en la conversión de filas del adaptador |
| V2 | 1 | El helper elude RLS, no se puede llamar a través de la API y las políticas funcionan sin un permiso sobre `is_active` | Conceder `is_active`; revisar la propiedad |
| V3 | 1 | La clave publicable corresponde a `anon` en local; el límite de filas en la configuración | Usar la clave local que sí lo haga; documentarlo |
| V4 | 1-2 | `tsx` resuelve `@/`; `postgres` ejecuta una transacción; `process.loadEnvFile` conserva las variables ya definidas; el `fetch` propio alcanza las llamadas de base de datos y de Storage | Usar importaciones relativas; pasar los valores explícitamente; envolver las llamadas que lo omiten |
| V5 | 2 | Estado 500 y texto visible en español, para página, layout y configuración ausente; el 404 sigue funcionando con un layout async | **Detener la porción 2b** para un rediseño o una decisión sobre la especificación, e informar qué aparece sin JavaScript |
| V6 | 2 | Una variable vacía no se reemplaza desde `.env.local`; tres servidores entran en memoria | Ejecutar los servidores defectuosos de a uno |
| V7 | 4 | Columna generada como destino de clave foránea; incrustación mediante claves compuestas nombradas | Trigger; unir las categorías en el adaptador |
| V8 | 5 | Creación del bucket por migración; descarga privada con la clave publicable bajo RLS; el optimizador lee `/imagenes/...`; cómo informa Storage "inexistente" y "denegado"; si `db reset` borra los archivos; si la clave publicable puede crear una URL firmada para una imagen visible, y que no pueda para la de un borrador | Declarar el bucket en la configuración; alternativa de bucket público |

## Preguntas abiertas

Ninguna bloquea la fase de tareas.

- [ ] Usuario: aprobar nueve commits de hasta unas 380 líneas en lugar de seis porciones.
- [ ] Dueño: ¿alcanza un nivel de subcategoría para la indumentaria? Se necesita antes de la porción 4. Valor por defecto: sí.
- [ ] Supuesto a confirmar cuando convenga: cargar la demo reemplaza los productos ficticios, así que las capturas muestran solo productos demo.
