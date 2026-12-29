## Exploración: catalog-persistence

Fecha: 2026-12-29. Rama `desarrollo`. Solo lectura. CodeGraph: no había índice `.codegraph/` ni un shell disponible para crearlo; se usaron herramientas de archivos.

### Estado actual (verificado)

- Puerto: `listCategories`, `listProducts({categorySlug?})`, `getProductBySlug`; solo productos publicados y variantes activas, en orden de presentación; los fallos de infraestructura rechazan la promesa (`src/domain/catalog/repository.ts:3-15`).
- `Product` = slug, nombre, descripción, una categoría, `optionNames` (0-2), variantes no vacías {id, optionValues, price, availability} (`src/domain/catalog/product.ts:16-31`). `createProduct` exige un valor por opción, combinación única, id único y al menos una variante.
- `publishProduct` deriva la disponibilidad de `stock` y filtra las variantes inactivas (`src/domain/catalog/record.ts:38-59`). Un adaptador de base de datos que lee con una clave pública nunca ve el stock, así que no puede llamarlo; debe construir `ProductInput` con `availability` y llamar a `createProduct`.
- `src/composition/catalog.ts:9-14` elige la fuente y llama a `connection()`.
- La suite de contrato `tests/contract/catalog-repository.contract.ts` recibe `create(seed: CatalogSeed)`. Exige: orden de presentación de categorías y productos independiente del alfabeto; una categoría vacía; productos en borrador, archivados y con todas las variantes inactivas ocultos; orden de variantes conservado (los ids tienen forma de UUID, fuera de orden numérico); conjuntos exactos de claves públicas para categoría, producto y variante (líneas 221-249).
- La interfaz usa una sola imagen de marcador de posición fija en el código (`product-card.tsx:14-20`, `product-detail.tsx:38-46`). No existe `error.tsx` bajo `src/app`.
- El texto del aviso de muestra está en `src/app/(catalog)/layout.tsx:16`.
- `tests/adapters/in-memory/sample-catalog.test.ts` fija exactamente tres categorías y siete productos; las especificaciones e2e fijan nombres, precios, ids de variante (`product.spec.ts:54,234`) y el aviso.
- Especificaciones: `openspec/specs/catalog-browsing/spec.md` indica exactamente tres categorías "sin subcategorías" (líneas 16-18); los datos de muestra MUST ser ficticios, sin marcas reales, sin afirmaciones de salud, con imágenes de marcador de posición (líneas 254-262); precios con dos decimales (85-87); el stock nunca se envía al navegador (210-219); la compilación MUST NOT necesitar base de datos ni secreto (304-306); las pruebas de la fuente de datos son independientes de la fuente (314-322).
- `playwright.config.ts`: un worker, compila e inicia la aplicación. `vitest.config.mts` incluye `tests/**/*.test.ts`. `package.json` no tiene paquetes de Supabase.

### Ajuste del catálogo real (verificado contra el texto extraído)

Son 58: 15 suplementos (4 proteínas, 4 creatinas, 3 pre-entrenos, 4 de salud), 3 shakers, 9 botellas, 5 barras de proteína, 17 de mujer (11 prendas superiores, 6 inferiores), 9 de hombre (4 shorts, 5 remeras). Todos los precios son pesos enteros, así que centavos = pesos x 100. La correspondencia entre nombre y precio se volvió a verificar por posición de columna.

Se ajustan hoy:
- Una proteína de 2 lb: una opción `Sabor`, 5 valores, un precio.
- Creatina, pre-entreno, shakers, botellas: sin opciones, una variante.
- Shorts de hombre: una opción `Talle` (M, L, XL, XXL).
- Prendas de mujer: una opción `Color`.

No se ajustan o están incompletos:
- Las prendas de mujer no tienen talles; las de hombre no tienen colores ("Consultar color", "Colores disponibles"). Modelar solo lo impreso; agregar la segunda opción más adelante. No existe un estado "consultar".
- El stock no está en el catálogo, aunque `stock` es obligatorio.
- La profundidad de categorías es de tres en indumentaria (Indumentaria > Femenina > Superior/Inferior; Masculina > Shorts/Remeras). "Un nivel de subcategoría" no alcanza sin aplanar los nombres, como "Mujer - Superior".
- Nombres duplicados: tres barras de proteína de la misma marca que difieren por sabor (lo natural es un solo producto con `Sabor`); dos bermudas difieren solo por la marca; cuatro creatinas monohidrato similares. Los slugs necesitan marca, peso o código de modelo.
- Citrato de magnesio en polvo de 500 g y 60 cápsulas: dos productos, o uno con una opción `Presentacion`.
- Dos botellas tienen especificaciones impresas idénticas pero precios distintos. Preguntar al dueño.
- La proteína vegetal no indica sabor; una creatina no indica peso; una barra dice "sabores surtidos" (no enumerables).
- Las prendas genéricas de mujer no tienen marca, así que la marca debe ser opcional.
- Un conjunto de indumentaria es un único conjunto con un precio, no un combo; mantenerlo como un producto.
- Las descripciones de productos contienen afirmaciones de salud y rendimiento, que la especificación actual prohíbe para los datos de muestra.

### Opciones de esquema

Opciones y variantes:
| Enfoque | Ventajas | Desventajas | Esfuerzo |
|---------|----------|-------------|----------|
| `option_names text[]` en el producto, `option_values text[]` en la variante, con restricciones check y unique | Refleja el dominio 1:1, adaptador simple | Valores sin normalizar; la administración debe mantenerlos consistentes | Bajo |
| Tablas normalizadas de opciones y valores | Más limpio para la administración, imágenes ligadas al color | Más tablas, uniones y políticas | Alto |

Se recomiendan los arreglos. Otras tablas: `categories(id, slug, name, padre_id, position)`, `marcas(id, slug, nombre)`, `products(..., category_id, marca_id null, status, position)`, `variants(id uuid, product_id, price_centavos bigint check >= 0, stock int check >= 0, is_active, position)`, `imagenes_producto(producto_id, ruta, texto_alternativo, posicion)`. Subcategoría: `padre_id` autorreferenciado con la profundidad exigida por código o restricción; `listProducts` sobre una categoría superior debe incluir los descendientes (casos de contrato nuevos). El contrato de orden requiere columnas `position` explícitas.

Ocultar el stock:
| Enfoque | Ventajas | Desventajas |
|---------|----------|-------------|
| A. Columna generada almacenada `in_stock` + permisos por columna que omiten `stock` + RLS | Se aplica RLS; sin vistas; `anon` no puede seleccionar, filtrar ni ordenar por `stock` | `select *` falla; listas de columnas explícitas |
| B. Vista "definer" que expone la disponibilidad, sin permisos sobre la tabla base | Un solo lugar para la proyección | Las vistas eluden RLS por defecto; el filtrado vive en la vista |
| C. Tabla de stock separada sin permiso para `anon` + indicador mantenido por trigger | Separación fuerte | Más piezas móviles |
| D. El servidor lee con la clave secreta | Trivial | Elude RLS; rechazado |

Se recomienda A. PostgreSQL mantiene los privilegios de las columnas generadas separados de los de las columnas base. Las vistas `security_invoker` no ayudan por sí solas, porque quien consulta sigue necesitando privilegios sobre la base.

RLS: `anon` solo select; productos donde `status = 'published'`; variantes donde `is_active` y el producto padre está publicado; imágenes de productos publicados. Trampa (surge del comportamiento de Postgres, no se probó aquí): una política de productos que consulta variantes mientras la política de variantes consulta productos produce recursión infinita de políticas; usar un helper `security definer` en un esquema no expuesto, o verificar "tiene variante activa" solo en el adaptador (eso permitiría que la API devuelva el nombre de un producto así).

Permisos: los proyectos nuevos de Supabase ya no exponen automáticamente las tablas nuevas de `public`; las migraciones deben hacer `grant` explícito a `anon` y `service_role` (seed y pruebas), y deberían hacer `revoke all` primero para que el comportamiento sea el mismo con cualquiera de los dos valores por defecto. No está verificado si el entorno local sigue el nuevo valor por defecto.

Imágenes: bucket público, nombres de objeto aleatorios; la tabla guarda la ruta. Los objetos públicos se pueden leer por URL sin importar el estado del producto. No existen fotos originales, así que las imágenes son opcionales con el marcador de posición actual como alternativa. `next/image` bloquea las IP locales por defecto (`dangerouslyAllowLocalIP: false` en Next 16.5.3), por lo que el Storage local necesita o una opción solo de desarrollo más `remotePatterns`, o `unoptimized`; conviene `unoptimized` o un ajuste condicionado por env para que la compilación no necesite env. Usar archivos ráster, no SVG, en Storage.

### Supabase local en Windows

- Instalar la CLI como devDependency con versión fija (`npm i -D supabase`, Node 20+) y ejecutar `npx supabase`; Scoop es la otra opción documentada. Docker Desktop es el runtime recomendado; el runtime nativo no figura para Windows.
- `supabase init` crea la configuración (la documentación ahora dice `config.jsonc`; se puede convertir a TOML). `start`, `status`, `stop`, `db reset`; las migraciones están en `supabase/migrations`; los seeds son por defecto `supabase/seed.sql`, que se ejecuta en el primer inicio y en cada reinicio.
- Los buckets se pueden declarar en la configuración con `objects_path`, y se crean y llenan al iniciar o reiniciar.
- Los servicios que no se usan (realtime, edge runtime, studio, auth por ahora) se pueden deshabilitar; analytics está apagado por defecto.
- Existe pgTAP mediante `supabase test db`; en su lugar, RLS se puede probar en Vitest a través de la API con la clave publicable, que prueba lo que la aplicación realmente hace.
- Sin verificar: estado del daemon de Docker, tamaño y tiempo de descarga de las imágenes, conflictos de reserva de puertos de Windows, nombres de las variables de salida de `supabase status -o env`, comportamiento exacto de las claves locales en la versión instalada.

Aislamiento de las pruebas: la suite de contrato supone un catálogo por lo demás vacío. Opciones: (a) truncar y sembrar con la clave secreta por suite sobre el único entorno local; (b) un segundo entorno con otros puertos; (c) un esquema duplicado. Se recomienda (a), con cada suite sembrando lo que necesita. Mantener `npm test` sin Docker; agregar `npm run test:db` para las pruebas de contrato y RLS, que deben fallar de forma visible (no omitirse) cuando el entorno está detenido. Entonces e2e depende de Docker: su preparación global siembra el `sampleCatalog` ficticio, lo que mantiene válidas la mayoría de las aserciones existentes.

### Acceso a datos en Next.js

- Cliente `@supabase/supabase-js` solo de servidor con la clave publicable (rol anon, se aplica RLS), `persistSession: false`. Sin `@supabase/ssr` hasta que exista autenticación (etapa 5). La clave secreta solo en los scripts de seed y de pruebas. Documentación: la publicable tiene privilegios bajos, la secreta elude RLS, las claves heredadas anon/service_role están previstas para quedar obsoletas a comienzos de 2027.
- Variables como `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (sin `NEXT_PUBLIC_`). Leerlas de forma diferida después de `connection()` para que la compilación no necesite env. El usuario crea los archivos `.env*` a mano.
- supabase-js devuelve `{ error }` en vez de lanzar: el adaptador debe lanzar para respetar el puerto.
- Mantener `connection()` para renderizar en cada solicitud; sin `loading.tsx` ni Suspense por encima de `notFound()`. Un slug desconocido devuelve null y luego 404; un fallo de la base de datos debe ser 500, nunca 404. Agregar un `error.tsx` en español.
- Conservar el adaptador en memoria para las pruebas sin Docker. La composición debe fallar cuando falta configuración, sin recurrir nunca en silencio a los datos ficticios.

### Carga de datos reales

El repositorio puede ser público. Nunca versionar el número de teléfono, las claves ni el PDF. Opciones: (a) versionar el seed real (nombres, precios, descripciones neutras reescritas); (b) seed local ignorado por git, versionando solo datos ficticios; (c) volver privado el repositorio primero. Recomendación: las pruebas usan solo datos ficticios; el catálogo real es un comando de seed separado, que se versiona solo después de que el usuario decida sobre la publicación. Valores faltantes: no inventar talles ni colores; el stock necesita un valor provisorio de desarrollo explícito y etiquetado (no presentado como real) con un aviso visible "Catálogo de prueba: precios y disponibilidad sin confirmar". Usar datos reales exige modificar los requisitos de datos de muestra de la especificación.

### Áreas afectadas

- `src/domain/catalog/{product,record,repository,listing}.ts` - marca, subcategoría, imágenes; semántica del filtro
- `src/adapters/in-memory/*`, nuevo `src/adapters/supabase/*`, `src/composition/catalog.ts`
- `src/app/**` - tarjeta, galería del detalle, navegación y páginas de categoría, aviso, `error.tsx`; `next.config.ts`
- `tests/contract`, `tests/domain`, `tests/adapters`, `tests/app`, `tests/e2e`, configuración de Playwright y Vitest
- nuevo `supabase/` (configuración, migraciones, seed, imágenes); `package.json`; `README.md`; `openspec/config.yaml`
- especificaciones: `catalog-browsing` (modificada), `project-tooling` (requisitos previos, comandos), nueva `catalog-persistence`

### Recomendación

Persistir primero el modelo actual, demostrar la paridad y después ampliar. Así se validan Docker, los permisos y RLS contra un contrato sin cambios antes de que el modelo se mueva; el costo es una segunda migración.

### Tamaño y división en porciones (estimación, líneas propias, sin lockfile)

| Porción | Contenido | Líneas |
|---|---|---|
| 1 | Herramientas de Supabase, esquema base, permisos, RLS, pruebas de RLS | 300-400 |
| 2 | Adaptador de Supabase, arnés de contrato, composición, página de error, seed para e2e | 250-400 |
| 3 | Marca y subcategorías: dominio, ambos adaptadores, migración, navegación | 350-450 |
| 4 | Imágenes múltiples y Storage, galería, configuración de imágenes | 250-350 |
| 5 | Seed del catálogo real (58 productos), aviso, especificación y documentación | 400-800, sobre todo datos |

Total: unas 1.550-2.400. Riesgo del presupuesto de 400 líneas: alto. Se recomiendan porciones encadenadas; la porción 5 es candidata a una excepción de tamaño.

### Riesgos

- El daemon de Docker no estaba en ejecución en la última comprobación; toda la etapa queda bloqueada sin él.
- Filtración de stock o de borradores por permisos o políticas erróneos; necesita pruebas negativas con la clave publicable.
- Recursión de políticas entre productos y variantes.
- E2E ahora requiere Docker, y no hay CI.
- Las marcas de terceros y las afirmaciones de salud necesitan una decisión antes de publicar.

### Listo para la propuesta

Sí, después de las decisiones de producto siguientes (la propuesta puede empezar con valores por defecto declarados).

1. Jerarquía de indumentaria: tres niveles, o dos con nombres combinados.
2. Stock desconocido: valor provisorio de desarrollo etiquetado, o un nuevo estado "consultar disponibilidad".
3. Versionar el catálogo real en un repositorio que puede ser público, mantenerlo local o volver privado el repositorio; conservar o reescribir las descripciones con afirmaciones de salud.
4. Si se muestran marcas de terceros en el sitio público.
5. Precios con o sin ",00".
6. Entrega: aprobar porciones encadenadas (ask-on-risk).

### Fuentes

- https://supabase.com/docs/guides/local-development/cli/getting-started
- https://supabase.com/docs/guides/local-development/cli/config
- https://supabase.com/docs/guides/local-development/seeding-your-database
- https://supabase.com/docs/guides/local-development/cli/testing-and-linting
- https://supabase.com/docs/guides/api/api-keys
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/database/postgres/column-level-security
- https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically
- https://www.postgresql.org/docs/current/ddl-generated-columns.html
- https://github.com/orgs/supabase/discussions/12390 (carga inicial de Storage, a partir del resumen de una búsqueda)
- `node_modules/next/dist/docs/app/api-reference/components/image.md:906-930`, `node_modules/next/dist/shared/lib/image-config.js:115`
