# MoveFit

Aplicación web de MoveFit, una tienda de suplementos, indumentaria deportiva y
accesorios deportivos. Sirve un catálogo público en español con datos de muestra
ficticios, o con una [demo local](#demo-local) que no se versiona. Todavía no hay
carrito ni pedidos. El [panel de administración](#panel-de-administración)
permite cargar y publicar productos. Las páginas leen el catálogo de una base de
datos local en cada solicitud.

## Requisitos previos

- Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`, con npm
- Git
- Docker, para la base de datos local: la necesitan las páginas del catálogo,
  `npm run db:seed`, `npm run demo:load` y `npm run demo:remove`; y para el
  [entorno de pruebas](#entorno-de-pruebas), que necesitan `npm run test:db` y
  `npm run test:e2e`

Para crear la [cuenta del dueño](#cuenta-del-dueño) hacen falta la base en
ejecución y los dos archivos de entorno.

Las páginas necesitan las variables de `.env.local` y ninguna credencial
privilegiada (vea [Base de datos local](#base-de-datos-local)). `npm run build` y
`npm test` no necesitan variables ni base de datos. No hace falta ninguna cuenta
de hosting.

## Preparación

```sh
npm ci
npx playwright install chromium
```

`npm ci` instala las versiones exactas de `package-lock.json`. El segundo comando
descarga el navegador para las pruebas de extremo a extremo; ejecútelo una vez, y
de nuevo después de actualizar Playwright.

## Comandos

| Comando | Qué hace |
|---------|----------|
| `npm run dev` | Servidor de desarrollo en `http://localhost:3000` |
| `npm run build` | Compilación de producción |
| `npm run start` | Sirve la compilación de producción; antes ejecute `npm run build` |
| `npm run lint` | ESLint, incluida la regla de importaciones del dominio; las advertencias fallan |
| `npm run typecheck` | Genera los tipos de Next.js y luego ejecuta TypeScript |
| `npm test` | Pruebas de Vitest que no necesitan base de datos, una sola ejecución |
| `npm run test:db` | Pruebas de Vitest contra la base de datos del entorno de pruebas, que debe estar en ejecución |
| `npm run db:start` | Inicia el entorno local de Supabase en Docker |
| `npm run db:stop` | Lo detiene y conserva sus datos |
| `npm run pruebas:iniciar` | Genera e inicia el [entorno de pruebas](#entorno-de-pruebas), o aplica sus migraciones nuevas |
| `npm run pruebas:detener` | Lo detiene y **descarta sus datos**; no toca la base de desarrollo |
| `npm run db:reset` | **Borra todos los datos de la base local**, incluida la cuenta del dueño, aplica las migraciones y carga el catálogo ficticio; se niega si hay datos ingresados a mano |
| `npm run cuenta -- <correo>` | Crea la [cuenta del dueño](#cuenta-del-dueño) en la base local o le restablece la contraseña |
| `npm run db:seed` | Carga o restaura el catálogo ficticio en la base de datos local; se niega si hay una demo cargada |
| `npm run demo:load` | Carga la demo de `demo/catalogo.json`, o del archivo indicado después de `--`; **quita los productos de muestra** |
| `npm run demo:remove` | Elimina todos los datos demo y sus fotos guardadas |
| `npm run test:e2e` | Compila y ejecuta las pruebas de Playwright en Chromium; necesita el entorno de pruebas |

`npm run test:db` y `npm run test:e2e` necesitan el entorno de pruebas; las
demás verificaciones se ejecutan con Docker detenido. Fallan, sin omitir pruebas,
cuando ese entorno no está en ejecución, y no recurren a la base de desarrollo.

`npm run test:e2e` compila la aplicación y la sirve en
`http://127.0.0.1:3100`, `:3101` y `:3102`, así que esos puertos deben estar
libres. Los dos últimos servidores no pueden leer sus datos y prueban la página de
error. Antes de las pruebas deja el catálogo ficticio y al terminar lo restaura,
también si alguna falla. Ejecutar `npx vitest run --config vitest.db.config.mts`
o `npx playwright test` directamente se niega, porque faltan las variables del
entorno de pruebas.

## Panel de administración

El panel está en `/panel` y solo entra la [cuenta del dueño](#cuenta-del-dueño),
con su correo y contraseña en `/panel/ingresar`. **Salir** cierra la sesión en ese
dispositivo. Las secciones marcadas como **Pronto** todavía no existen. Sus páginas
no se guardan en cachés ni se ofrecen a los buscadores.

**Productos** lista todo el catálogo con su estado y su stock, permite buscar por
nombre (sin distinguir mayúsculas ni acentos), y crear y editar. Para guardar un borrador alcanzan el nombre y la categoría; los montos se
escriben en pesos, sin centavos. Los productos nuevos aparecen primero, en el panel
y en la tienda. Si un producto tiene opciones, su stock todavía no se edita desde
el panel, y si sus variantes tienen precios distintos se pide el precio que tendrán
todas.

Guardar no publica. **Publicar** muestra el producto en la tienda y se deshabilita
mientras haya cambios sin guardar; si falta algo (nombre, descripción, categoría,
precio o una variante activa), lo dice y el producto sigue como borrador.
**Archivar** lo quita de la tienda y **Restaurar** lo devuelve como borrador. Los
productos no se borran.

## Base de datos local

Con Docker en ejecución, `npm run db:start` inicia Supabase en esta máquina; la
primera ejecución descarga sus imágenes. La primera vez, ejecute `npm run
db:seed` después de crear los archivos para cargar el catálogo ficticio. Luego `npx supabase status` muestra los
valores para dos archivos que no se versionan:

| Archivo | Variable | Etiqueta en `status` |
|---------|----------|----------------------|
| `.env.local` | `SUPABASE_URL` | Project URL |
| `.env.local` | `SUPABASE_PUBLISHABLE_KEY` | Publishable |
| `.env.tools.local` | `SUPABASE_SECRET_KEY` | Secret |
| `.env.tools.local` | `SUPABASE_DB_URL` | Database URL |

`.env.example` enumera los cuatro nombres sin valores. Solo se aceptan direcciones
locales. Next.js carga `.env.local` pero no `.env.tools.local`, así que el secreto
queda fuera de la aplicación.

### Cuenta del dueño

Hay una sola cuenta con permiso para administrar y nadie puede registrarse solo:
`supabase/config.jsonc` cierra el registro y exige contraseñas de **12
caracteres o más**. Si la base ya estaba en ejecución cuando cambió esa
configuración, ejecute `npm run db:stop` y `npm run db:start`; los dos conservan
los datos.

Con la base en ejecución:

```sh
npm run cuenta -- correo@ejemplo.com
```

El comando pide la contraseña dos veces sin mostrarla; no la recibe como
argumento ni la guarda en ningún archivo. Si la cuenta no existe, la crea y la
registra como dueña. **Para recuperar el acceso**, ejecútelo de nuevo con el
mismo correo: cambia la contraseña y cierra las sesiones, sin duplicar la
cuenta. Con otro correo se niega. Solo actúa sobre una base de este equipo. No
hay pantalla para recuperar la contraseña.

Un token de acceso ya emitido sigue sirviendo hasta vencer, como máximo una hora
(`jwt_expiry`). Para cortar el permiso de inmediato, borre la fila de
`private.administradores`; el comando la vuelve a crear.

#### En el proyecto publicado

El comando no actúa sobre el proyecto alojado. En su panel de Supabase:

1. En los ajustes de autenticación, desactive el registro de usuarios nuevos y
   fije el largo mínimo de contraseña en 12.
2. En la sección de usuarios, agregue la cuenta con su correo y contraseña,
   marcada como confirmada.
3. En el editor SQL, con las migraciones ya aplicadas, regístrela como dueña:

   ```sql
   insert into private.administradores (usuario_id)
   select id from auth.users where email = 'correo@ejemplo.com';
   ```

Para recuperar el acceso, elimine esa cuenta en la sección de usuarios (su
permiso y sus sesiones se borran con ella) y repita los pasos 2 y 3. Así la
contraseña no queda escrita en el historial del editor SQL.

### Entorno de pruebas

`npm run pruebas:iniciar` genera en `.pruebas/`, que no se versiona, un segundo
proyecto local (`MoveFit-pruebas`) con las mismas migraciones, puertos `553xx`
(API en 55321 y base en 55322) y datos separados. Agrega la tabla
`entorno_pruebas.marca`, que solo existe allí. Puede estar en ejecución a la vez
que la base de desarrollo.

`npm run test:db` y `npm run test:e2e` usan solo ese entorno: piden sus claves a
la CLI y las pasan al proceso, sin leer ni escribir archivos de entorno. Por eso
no modifican la base de desarrollo, y puede tener en ella datos propios o una
demo cargada. Antes de borrar hay dos controles:

1. el destino debe ser este equipo, en los puertos 55321 y 55322;
2. la base debe tener la tabla marcadora, comprobada en la misma transacción que
   borra.

Pasados los controles, las pruebas **borran todo el catálogo del entorno de
pruebas**, incluidos sus datos `store`, y dejan el catálogo ficticio al
terminar.

Después de agregar una migración, vuelva a ejecutar `npm run pruebas:iniciar`.
Si cambia o quita una ya aplicada, o cambia `supabase/config.jsonc`, ejecute
antes `npm run pruebas:detener`.

### Datos de desarrollo

`npm run db:seed` escribe el catálogo de muestra ficticio. Reemplaza solo las
filas cuyo origen es `sample`, agrega las categorías principales que falten y deja
las demás filas como están. Si hay productos demo, se niega y no cambia nada:
ejecute antes `npm run demo:remove`. Si ya hay una marca con el mismo nombre, sin
distinguir mayúsculas, o una subcategoría con el mismo slug en la misma categoría,
la usa sin modificarla. Una marca o subcategoría de muestra que usa otro producto
se conserva. Si una fila que no es de muestra ya
usa uno de sus slugs de producto, no cambia nada e indica cuál.
Después sube las imágenes neutras de `scripts/catalog/imagenes-muestra/`, cada una
nombrada con el SHA-256 de su contenido, y reemplaza las que ya estén guardadas.
`npm run test:db` y `npm run test:e2e` también las suben, en su propio entorno.

Las migraciones están en `supabase/migrations/`. Después de agregar una, ejecute
`npm run db:reset`, que borra todo (**también los datos demo, sin preguntar**),
aplica las migraciones y carga el catálogo ficticio. Nunca carga la demo. Antes
verifica los datos:

| Qué encuentra | `npm run db:reset` |
|---------------|--------------------|
| Ningún dato ingresado a mano, o ninguna tabla del catálogo | Reinicia |
| Productos, marcas o subcategorías `store`, categorías agregadas o categorías principales modificadas | Se niega y enumera hasta cinco nombres |
| La base no responde, la verificación falla o `SUPABASE_DB_URL` no es la base `postgres` del puerto 54322 | Se niega: no puede descartar datos ingresados a mano |

`npm run db:reset -- --borrar-datos-store` omite la verificación y **borra también
los datos ingresados a mano**. Ejecutar `npx supabase db reset` directamente
elude la protección y **borra todos los datos locales**.

La base de datos decide qué pueden leer los visitantes, mediante la clave
publicable: las columnas públicas de las categorías, los productos publicados,
sus variantes activas, sus registros y archivos de imagen y las marcas que usa
algún producto visible. Las cantidades
de stock, los borradores, los productos archivados, las variantes inactivas y el
origen de una marca no se pueden leer, y nada se puede escribir. Un producto es
visible solo si está publicado y tiene una variante activa. Cada fila registra su
origen (`store`, `sample` o `demo`), en la columna `origin` o, en `marcas`,
`origen`; una fila agregada a mano es `store`.

Solo el dueño puede escribir con una sesión iniciada. Es la única fila que admite
`private.administradores`; `public.es_dueno()` indica si la sesión es la suya.
Con ella lee todo el catálogo, incluidos borradores y stock; crea y cambia
productos, variantes, categorías, marcas y registros de imagen; sube y borra
archivos `store/` sin uso, y no puede borrar productos ni variantes ni escribir
el origen. Cualquier otra cuenta autenticada no lee ni cambia nada, y quitar la
fila corta el acceso en la operación siguiente.

Para aplicar una migración nueva **sin borrar datos**, ejecute
`npx supabase migration up` con la base en ejecución; `npx supabase migration
list` muestra antes cuáles están pendientes.

Una marca es una fila de `marcas` (`nombre`, único sin distinguir mayúsculas) y un
producto la indica en `products.marca_id`, que es opcional. La tarjeta y el
detalle muestran su nombre; sin marca no muestran nada.

Una subcategoría es una fila de `categories` con `padre_id`; hay un solo nivel. Su
slug es único entre las subcategorías de la misma categoría. Un producto indica su
categoría principal en `category_id` y, si tiene, la subcategoría en
`subcategoria_id`; la base rechaza la subcategoría de otra categoría.

Los registros de imagen son filas de `imagenes_producto` (`producto_id`, `ruta`,
`texto_alternativo` opcional y `posicion`). Los archivos están en el bucket
privado `imagenes-producto` (hasta 5 MB; JPEG, PNG o WebP) y la `ruta` es
`<origen>/<sha256 del contenido>.<jpg|png|webp>`. La aplicación los sirve en
`/imagenes/<ruta>` leyéndolos con la clave publicable, así que la imagen de un
borrador o de un producto archivado responde 404. `npm run db:reset` borra los
registros, pero los archivos quedan en el volumen de Docker sin que nadie pueda
leerlos; el siguiente seed vuelve a subir los suyos.

La tarjeta muestra la primera imagen y el detalle permite elegir las demás. El
texto alternativo es `<producto>: <texto_alternativo>` o, sin ese texto,
`<producto>, imagen 2 de 3`. Sin imágenes se muestra el marcador de posición, y
si falta el archivo, la página se sirve igual y muestra el texto alternativo.

**Límite conocido:** la imagen de un producto que estuvo publicado puede seguir
accesible en una URL ya conocida después de archivarlo:

- el optimizador de Next.js (`/_next/image`) guarda el resultado al menos cuatro
  horas y no se puede invalidar, y `/imagenes/...` permite una hora de caché;
- mientras la imagen era visible, cualquiera con la clave publicable pudo crear en
  Storage una URL firmada con el vencimiento que quisiera.

Ninguna de las dos URL se puede adivinar, y ninguna llega a la imagen de un
producto que nunca se publicó.

Una tabla nueva en `public` recibe los permisos por defecto de Supabase.
Revóquelos, habilite la seguridad por filas y conceda solo lo que necesitan los
visitantes; de lo contrario `npm run test:db` falla.

La CLI de Supabase informa datos de uso salvo que se desactive con
`npx supabase telemetry disable`.

## Catálogo

| URL | Página |
|-----|--------|
| `/` | Inicio: portada, categorías y carrusel con los primeros productos del catálogo |
| `/productos` | Todos los productos publicados |
| `/categorias/<slug>` | Una categoría, con los productos de sus subcategorías: `suplementos`, `indumentaria` o `accesorios` |
| `/categorias/<slug>/<subcategoria>` | Los productos de una subcategoría, por ejemplo `indumentaria/mujer` |
| `/productos/<slug>` | Detalle del producto; `?variante=<id>` selecciona una variante y `?imagen=<n>` una imagen |
| `/imagenes/<ruta>` | Una imagen de producto visible; cualquier otra responde 404 |

El menú del encabezado muestra el listado y las categorías principales; en una
categoría se agregan sus subcategorías. Una subcategoría sin
productos muestra un mensaje; una desconocida o bajo otra categoría responde 404.
Los productos desconocidos y los no publicados responden 404. Las páginas del
catálogo se renderizan en cada solicitud, así que un cambio en la base de datos
aparece sin recompilar. Los valores de opción y los controles
de imagen son enlaces, así que la selección funciona sin JavaScript; elegir una
cosa conserva la otra. Al navegador llega solo la
disponibilidad, nunca las cantidades de stock.

Cuando la base de datos no responde o falta la configuración, las páginas
responden 500 con "No pudimos cargar la página" y un botón "Reintentar"; no se
recurre a datos de muestra ni se muestra el detalle del error, que queda en el
registro del servidor. **Límite conocido:** sin JavaScript, esa página de error y
la de "Página no encontrada" se ven en blanco, aunque el estado HTTP es correcto.

### Identidad y movimiento

En teléfonos y tabletas el menú se despliega desde un botón; desde 1024 px se ve
en el encabezado.

El sitio usa los colores y el logo de MoveFit (`public/marca/`) sobre fondo claro.
La tipografía es Saira: `next/font` la descarga de Google al compilar y la sirve
desde el propio sitio, así que la primera compilación necesita internet. Las
tarjetas se inclinan hacia el cursor (solo con ratón) y, al bajar, avanzan las
cintas y se achica el encabezado. Con "reducir movimiento" activado nada se mueve.
El carrusel no avanza solo y, sin JavaScript, se desliza igual.

### Datos de muestra

Los productos, las marcas, las imágenes y los precios son inventados y están en
`src/adapters/in-memory/sample-catalog.ts`; `npm run db:seed` los escribe en la
base de datos y las páginas del catálogo dicen que son de muestra mientras haya
alguno visible, salvo que haya una [demo](#demo-local) cargada. Con solo productos
del dueño no muestran ningún aviso. La
aplicación lee con el adaptador de `src/adapters/supabase/`; el adaptador en
memoria cumple el mismo contrato de `tests/contract/`. La fuente se elige en
`src/composition/catalog.ts`.

### Demo local

Sirve para mostrar el proyecto con productos de relleno que no se versionan. El
archivo es `demo/catalogo.json`, sus fotos van en `demo/imagenes/` y git ignora
toda la carpeta `/demo/`. Con la base de datos en ejecución, esto carga el ejemplo
ficticio versionado, lo quita y vuelve al catálogo de muestra:

```sh
npm run demo:load -- scripts/catalog/ejemplo-demo/catalogo.json
npm run demo:remove
npm run db:seed
```

Sin un archivo después de `--`, `npm run demo:load` lee `demo/catalogo.json`.

- **Recargue las páginas abiertas** después de cargar o eliminar la demo, y antes
  de tomar capturas o videos: el aviso no cambia al navegar dentro del sitio.
- Mientras haya un producto demo visible, las páginas del catálogo dicen
  "Catálogo de demostración: los productos, los precios y la disponibilidad no
  están confirmados."
- La carga valida todo el archivo antes de escribir. Reemplaza los productos de
  muestra y la demo anterior, así que solo se ve la demo, y después queda igual
  al archivo. Recargar el mismo archivo da los mismos ids y URL.
- La carga nunca borra ni modifica filas `store`. Si hay productos de la tienda,
  avisa que se verán junto a la demo; si una marca o subcategoría ya guardada
  difiere del archivo, la conserva y avisa. Si un producto de la tienda ya usa un
  slug del archivo, no cambia nada.
- `npm run demo:remove` quita solo los datos demo y sus fotos guardadas, nunca el
  archivo ni las fotos locales. No restaura el catálogo de muestra: para eso
  ejecute `npm run db:seed`.
- **Los datos demo se pueden perder**: `npm run db:reset` los borra. Se
  recuperan con `npm run demo:load`; las ediciones hechas a mano en la base no.
  Las pruebas no los tocan.
- Los dos comandos solo aceptan una base de datos de este equipo.

#### Formato del archivo

`scripts/catalog/archivo-demo.ts` define y valida el formato; hay un ejemplo en
`scripts/catalog/ejemplo-demo/`.

| Clave | Contenido |
|-------|-----------|
| `versionFormato` | Siempre `1` |
| `stockProvisorio` | **Stock de demostración, no real**: entero de 0 a 1000000 que se aplica a todas las variantes |
| `subcategorias` | Opcional: `categoria`, `slug` y `nombre` de cada una |
| `productos[]` | `slug`, `nombre`, `categoria` (`suplementos`, `indumentaria` o `accesorios`), `descripcion` y `variantes` |
| | Opcionales: `marca`, `subcategoria` (declarada arriba para esa categoría), `opciones` (hasta dos nombres) e `imagenes` |
| `productos[].variantes[]` | `valores` (uno por opción; `[]` si no hay opciones) y `precioArs`, en pesos enteros |
| `productos[].imagenes[]` | `archivo`, solo el nombre de un archivo de `imagenes/`, y `textoAlternativo` opcional |

No hay otra forma de indicar stock: las claves desconocidas se rechazan. El orden
de las listas es el orden de presentación. Las fotos son PNG, JPEG o WebP de
hasta 5 MB y su contenido debe coincidir con la extensión. Las descripciones no
pueden afirmar nada sobre salud o rendimiento; la lista de términos rechazados
atrapa descuidos y no reemplaza la revisión manual. La validación informa todos
los problemas con su ubicación, por ejemplo `productos[4].variantes[1].precioArs`.

## Estructura

```text
src/app/              Páginas, componentes y estilos de Next.js
src/composition/      Elige la fuente de datos del catálogo
src/adapters/         Implementaciones de los puertos del dominio
src/domain/           Reglas de negocio, sin framework
scripts/catalog/      Herramientas de la base de datos local
scripts/pruebas/      Entorno de pruebas y ejecutor de sus pruebas
supabase/             Configuración y migraciones de la base de datos local
tests/domain/         Pruebas de Vitest de las reglas de negocio
tests/contract/       Expectativas que toda fuente de datos del catálogo debe cumplir
tests/adapters/       Ejecutan el contrato y verifican los datos de muestra
tests/app/            Pruebas de Vitest del marcado de componentes
tests/architecture/   Verificaciones de Vitest de la regla de importaciones del dominio
tests/scripts/        Pruebas de Vitest de las herramientas locales
tests/db/             Pruebas de esquema, acceso, escritor y contrato; entorno de pruebas
tests/e2e/            Pruebas de Playwright
openspec/             Especificaciones y planificación de cambios
```

## Regla de importaciones del dominio

Un módulo de `src/domain`, incluidas sus subcarpetas, solo puede importar `./...`
o `@/domain/...`, y el especificador no debe contener `..`. Se rechazan los
paquetes de framework, interfaz e infraestructura, los módulos nativos de Node,
otros alias, `import()`, `require`, `import x = require()`, los tipos de
importación y JSX. El código fuera de `src/domain` no tiene restricciones.

`npm run lint` informa las violaciones. Consulte
[src/domain/README.md](src/domain/README.md) para los detalles y para saber qué
no puede detectar la regla.
