# Propuesta: panel de administración (`panel-admin`)

El dueño podrá cargar y mantener todo su catálogo, y registrar sus ventas, desde el teléfono o la computadora y sin tocar código. El stock baja solo cuando él confirma una venta.

## Intención

Hoy los productos solo entran por comandos en la máquina de desarrollo. El dueño es quien conoce talles, colores, precios y stock, y no tiene forma de cargarlos. Las etapas siguientes (carrito, ofertas y combos) también necesitan productos y stock reales y confiables.

El cambio tiene éxito si el dueño completa sin ayuda este recorrido: ingresar, crear un producto, publicarlo, registrar una venta y ver el stock actualizado.

## Decisiones firmes del usuario

| Tema | Decisión |
|---|---|
| Quién administra | Solo el dueño, desde teléfono o computadora. Él carga los productos. |
| Características | Puede elegir o agregar las que hagan falta: atributos, opciones, categorías y subcategorías. |
| Stock | Cantidad por variante. Baja al confirmar la venta, nunca al enviarse un pedido. |
| Ventas | Botón "Registrar venta", útil también para ventas en persona o por Instagram; historial, y anulación que devuelve el stock. |
| Pedidos futuros | El carrito dejará pedidos pendientes que él confirma. Queda fuera de este cambio, pero el modelo debe admitirlo. |
| Precio | No cambia por sabor ni por talle. |
| Costo | El dueño carga el costo de cada producto para ver ganancias. Es privado: nunca llega a los visitantes. Cada renglón de venta guarda una copia del costo vigente. Las pantallas de estadísticas van en un cambio posterior. |
| Agotado | Se muestra "Sin stock". |

## Supuestos para revisar

**S1 a S3 fueron aprobados por el usuario el 2026-12-30.** S4 a S11 siguen siendo supuestos: se avanza con ellos salvo corrección.

| N.º | Supuesto | Consecuencia si se acepta |
|---|---|---|
| S1 | Hasta **dos opciones** por producto generan variantes con stock (por ejemplo, talle y color). El resto son **atributos** informativos libres, sin límite fijo (por ejemplo, material: algodón). | Se conserva el selector actual. Una tercera opción con stock propio exigiría rediseñarlo. |
| S2 | **Un precio por producto**, en pesos enteros. | Si dos pesos o presentaciones cuestan distinto, se cargan como productos separados. La decisión del usuario solo menciona sabor y talle. |
| S3 | La venta usa el **precio vigente** y lo guarda como copia. Sin descuento manual ni datos del cliente. | El historial puede diferir de lo cobrado si el dueño hizo una rebaja. |
| S4 | No se puede vender más que el stock cargado. | Si hay más unidades reales, el dueño corrige antes el stock. |
| S5 | La anulación es de la venta completa y se hace una sola vez. | Para una devolución parcial se anula y se registra de nuevo. |
| S6 | Una sola cuenta, con correo y contraseña y sin registro público. El alta y la recuperación se hacen por comando en local o desde el panel de Supabase cuando esté publicado. | No hay pantalla "olvidé mi contraseña": el dueño depende de quien administre Supabase. |
| S7 | Los productos se archivan y las variantes se desactivan; no se borran. | Las ventas y los futuros combos conservan sus referencias. |
| S8 | Una categoría, subcategoría o marca se puede eliminar solo si ningún producto la usa. | Permite corregir una creada por error. |
| S9 | Todo producto nace como borrador, tiene vista previa y se publica con una acción aparte. | Nada incompleto llega a los visitantes. |
| S10 | Las categorías principales se pueden crear y renombrar. Renombrar no cambia la dirección web. | Dejan de ser exactamente tres; los enlaces compartidos siguen sirviendo. |
| S11 | Varias fotos por producto, con orden propio. El texto alternativo se genera solo y se puede editar. | El máximo por producto se fija en el diseño. |

## Pedido posterior y cambios siguientes

El 2026-12-30 el usuario pidió que el dueño pueda cambiar todo lo visible de la página y ver estadísticas del negocio, para que no dependa del desarrollador. Para mantener cada cambio revisable, se propone repartirlo así, después de este:

1. `contenido-editable`: portada, carrusel, productos destacados y de las animaciones, textos, imágenes y encendido de cada animación.
2. `ofertas-combos`: precios de oferta y combos, administrables desde el panel.
3. `estadisticas`: ventas, productos, stock y visitas.

Las animaciones se configuran (encender, textos, fotos, productos); no se diseñan nuevas desde el panel.

## Alcance

### Incluido

- Entorno de pruebas separado de la base de desarrollo, antes que todo lo demás.
- Ingreso y salida del dueño, y un comando local para crear o recuperar su cuenta.
- Listado de productos con su estado y stock; crear, editar, publicar, archivar y restaurar.
- Opciones con sus valores, variantes, stock por cantidad y atributos informativos, también visibles en el detalle público.
- Fotos: subir, ordenar, describir y quitar. Vista previa de borradores.
- Categorías, subcategorías y marcas.
- Registro de ventas con uno o más productos, historial y anulación.
- Panel usable desde 360 px de ancho, con la identidad existente.

### Fuera de alcance

- **Etapas posteriores de la v1:** buscador, ofertas, combos, carrito, pedidos pendientes y mensaje de WhatsApp.
- **Publicación** del sitio, proyecto alojado de Supabase, correo saliente y copias de seguridad automáticas.
- **Fuera de la v1:** pago en línea, varias cuentas o roles, facturación, reportes, datos de clientes e importación masiva.
- Orden manual de productos en la tienda.
- Cambiar el formato público de los precios, que hoy muestra dos decimales.

## Capacidades

### Capacidades nuevas

- `acceso-panel`: ingreso, salida, sesión, cuenta única, alta y recuperación, y rechazo de cualquier otra persona.
- `gestion-catalogo`: productos, opciones, variantes, atributos, precio, stock, fotos, estados, vista previa, categorías y marcas desde el panel.
- `registro-ventas`: registrar, listar y anular ventas, con su efecto sobre el stock.

### Capacidades modificadas

- `catalog-browsing`: las categorías principales dejan de ser exactamente tres; el detalle muestra los atributos del producto.
- `catalog-persistence`: categorías principales administrables; escritura permitida solo al dueño; un usuario autenticado que no es el dueño no obtiene nada; atributos almacenados; ventas nunca accesibles al público.
- `project-tooling`: entorno de pruebas aislado, comando de la cuenta del dueño, reinicio que también protege las ventas, y portada y README sin suponer tres categorías.
- `demo-catalog`: cargar o quitar la demo no debe borrar el historial de ventas ni fallar por él.
- `domain-isolation`: el directorio de reglas podrá contener reglas de ventas; hoy solo admite reglas del catálogo.

## Enfoque

| Tema | Propuesta | Motivo |
|---|---|---|
| Autorización | Sesión del dueño, seguridad por filas (RLS) y lista de administradores en la base | La base protege aunque falle la aplicación. Estar autenticado no alcanza. |
| Escritura | Funciones transaccionales en la base, ejecutadas con los permisos del dueño y revocadas al público | Producto y variantes, o venta y stock, se guardan completos o no se guardan. |
| Interfaz | Rutas `/panel` con Server Components y server actions; cada acción verifica al dueño | Sigue el patrón actual. `proxy` refresca la sesión, pero no es la barrera de seguridad. |
| Dominio | Puerto de administración separado de `CatalogRepository`; reglas de ventas en `src/domain/` | La lectura pública sigue sin conocer stock ni borradores. |
| Fotos | Reducir y recodificar en el navegador, y subir directo a Storage con la sesión del dueño | Evita límites de tamaño del servidor y elimina la ubicación guardada en la foto. |
| Precio | Un único valor en el panel, aplicado a todas las variantes del producto | Evita migrar la columna actual. El sitio conserva "Desde" para los datos que ya lo usan. |

### Modelo de ventas

- Una venta tiene estado, fecha y renglones. Cada renglón guarda la variante, la cantidad y una copia del nombre, las opciones y el precio.
- En este cambio existen solo **confirmada** y **anulada**. Confirmar es la única operación que descuenta stock; anular es la única que lo devuelve por una venta.
- El carrito podrá agregar después un estado **pendiente** que no toca el stock y se confirma con la misma operación. No se entregan ahora pantallas ni código de pedidos.
- Reenviar el mismo formulario no duplica la venta, y dos ventas simultáneas no pueden dejar stock negativo.
- Editar un producto con una pantalla desactualizada no debe pisar el stock que cambió una venta: el guardado se rechaza y pide recargar.

## Plan de cortes

Las líneas incluyen pruebas y documentación. Es una estimación gruesa: las anteriores quedaron cortas, sobre todo por las pruebas. Cada corte termina con el sitio público funcionando y sus verificaciones completas.

| Corte | Resultado verificable | Líneas |
|---|---|---:|
| **0. Aislamiento de pruebas** | Las pruebas corren con datos `store` en desarrollo y no los tocan | 250–400 |
| 1a. Autorización en la base | Solo el dueño tiene permisos; registro cerrado; comando de cuenta | 350–450 |
| 1b. Sesión y `/panel` | El dueño entra y sale; los demás son rechazados | 400–500 |
| 2a. Guardado de productos | Guardado atómico de un producto sin opciones, con precio y stock | 400–500 |
| 2b. Pantallas de productos | Listar, crear, editar, publicar y archivar | 400–600 |
| 3a. Guardado de variantes | Opciones y variantes con ids estables | 400–500 |
| 3b. Editor de variantes | Opciones, valores y stock usables desde el teléfono | 400–500 |
| 4. Atributos | Se cargan en el panel y se ven en el detalle público | 250–350 |
| 5a. Subida de fotos | Foto reducida, guardada y visible | 400–550 |
| 5b. Gestión de fotos y vista previa | Ordenar, describir y quitar; ver un borrador completo | 350–450 |
| 6. Categorías y marcas | Crear, renombrar y eliminar sin uso | 400–550 |
| 7a. Ventas en la base | Confirmar y anular con el stock correcto | 400–500 |
| 7b. Pantallas de ventas | "Registrar venta", historial y anulación | 400–550 |
| **Total** | | **4.800–6.400** |

Dependencias: 0 → 1a → 1b → 2a → 2b → 3a → 3b. Después de 3b, los cortes 4, 5, 6 y 7 son independientes entre sí. Si el dueño necesita antes las ventas, el 7 se puede adelantar.

### Primer corte: aislamiento de la base de pruebas

**Problema.** Todo lo que cree el panel queda marcado como `store`. Con un solo dato así, `test:db` y `test:e2e` se niegan a correr para no borrarlo. La primera prueba manual del panel bloquearía el desarrollo.

**Propuesta.** Un segundo entorno local de Supabase, descartable, con nombre de proyecto y puertos propios y las mismas migraciones.

- `test:db` y `test:e2e` usan solo ese entorno. Si no está en ejecución, fallan con un mensaje claro.
- Antes de escribir, las pruebas comprueban que el destino es el entorno de pruebas. Nunca recurren al de desarrollo.
- Se conservan la guarda de `db:reset` y la que rechaza destinos no locales.
- El corte no cambia la aplicación ni su esquema.

**Verificación inicial que puede detenerlo.** Comprobar que la máquina soporta los dos entornos a la vez. Si no, la alternativa es alternarlos: misma separación de datos, pero más lento.

### Entrega

Pronóstico para `ask-on-risk`, con presupuesto de 400 líneas:

- Decision needed before apply: Yes
- Chained PRs recommended: Yes
- 400-line budget risk: High

Antes de implementar, el usuario debe elegir la estrategia de encadenado o aceptar la excepción de tamaño. La bitácora ya admite commits de más de 400 líneas si son una función completa. Los commits los hace el usuario.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `supabase/migrations/` | Nuevo | Administradores, permisos y políticas, atributos, ventas y funciones de guardado |
| `supabase/config.jsonc` | Modificado | Registro desactivado y contraseña más exigente (hoy, mínimo de 6) |
| `scripts/catalog/` | Modificado | Entorno de pruebas, cuenta del dueño, protección de ventas y categorías principales hoy fijas |
| `src/domain/` | Nuevo/Modificado | Puerto de administración, validaciones, atributos y reglas de ventas |
| `src/adapters/supabase/` | Nuevo/Modificado | Cliente con sesión, separado del público, y adaptador de administración |
| `src/proxy.ts`, `src/app/panel/` | Nuevo | Sesión y pantallas del panel |
| `src/app/(catalog)/`, `src/app/_components/` | Modificado | Atributos en el detalle y categorías variables en portada y navegación |
| `tests/`, `playwright.config.ts`, `vitest.db.config.mts` | Modificado | Entorno aislado, y pruebas de permisos, panel y ventas |
| `package.json` | Modificado | Comandos nuevos, `@supabase/ssr` y posible paso de Zod a dependencia de producción |
| `README.md`, `openspec/config.yaml`, `docs/bitacora.md` | Modificado | Uso del panel y de las pruebas, y supuestos ya reemplazados |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Otra persona obtiene permisos de administración | Media | Registro cerrado, lista de administradores, control en cada acción y pruebas con dueño, otro usuario autenticado y público |
| Las pruebas borran datos reales | Media | Corte 0 primero; las pruebas verifican el destino antes de escribir |
| El stock queda mal por ventas simultáneas, doble envío o edición desactualizada | Media | Operación atómica, protección contra repetición y rechazo de ediciones desactualizadas |
| Un borrador o su foto se filtra por caché | Media | Vista previa y fotos del panel por una ruta privada sin caché; no reutilizar `/imagenes` |
| Se borra una foto que otro producto comparte | Media | Eliminar el archivo solo cuando nadie lo referencia |
| Quitar la demo afecta el historial de ventas | Media | Copia de los datos en cada renglón; prueba específica |
| El dueño pierde el acceso | Media | Comando local; procedimiento documentado para el proyecto publicado |
| Pérdida del catálogo cargado a mano | Baja en local, alta al publicar | No hacer la carga definitiva sin un plan de copias en la etapa de publicación |
| Fotos HEIC o Storage fallan en un teléfono real | Media | Emular el ancho en las pruebas; probar un teléfono real en la publicación, porque la red local limita la prueba |
| La estimación vuelve a quedar corta | Alta | Cortes independientes y conteo real al cerrar cada uno |

## Plan de reversión

- **Por corte:** revertir su commit. Los cortes son aditivos y el sitio público no depende del panel.
- **Corte 0:** revertirlo devuelve las pruebas a la base de desarrollo, con su guarda original. El entorno de pruebas se puede descartar.
- **Base de datos:** no editar migraciones ya aplicadas. Revertir con una migración nueva que primero quite políticas, permisos y funciones de escritura.
- **Datos:** antes de quitar tablas de ventas o atributos, exportarlas. No usar `db:reset` como reversión si hay datos del dueño.
- **Emergencia de seguridad:** quitar al dueño de la lista de administradores bloquea toda escritura sin afectar a los visitantes.
- **Punto delicado:** después de crear una cuarta categoría principal, el código anterior a este cambio no está preparado para ella. Reasignar sus productos antes de revertir el corte 6.

## Dependencias

- Docker con capacidad para dos entornos locales, o la alternativa de alternarlos.
- `@supabase/ssr`, compatible con la versión instalada de Next.js.
- Confirmación o corrección de S1 a S3 antes del diseño de datos.
- Elección de la estrategia de entrega antes de implementar.

## Criterios de éxito

- [ ] Con productos `store` y ventas en desarrollo, `npm run test:db` y `npm run test:e2e` pasan y esos datos no cambian.
- [ ] El dueño ingresa; el público y otro usuario autenticado no pueden leer ni escribir nada del panel, ni llamando directamente a la base.
- [ ] El dueño crea un producto con dos opciones, atributos y fotos, lo ve en vista previa y lo publica sin tocar código, en 360 px y en escritorio.
- [ ] Un borrador, sus fotos, el stock exacto y las ventas no llegan a los visitantes.
- [ ] Registrar una venta de 2 unidades sobre un stock de 5 deja 3. Anularla deja 5, y repetir la anulación no cambia nada.
- [ ] Una venta sin stock suficiente se rechaza completa. Dos ventas simultáneas de la última unidad dejan una sola confirmada.
- [ ] Al vender la última unidad, la siguiente visita muestra "Sin stock".
- [ ] El historial no cambia si después se edita el precio, se renombra o se archiva el producto.
- [ ] Una categoría principal nueva aparece en la navegación, y al renombrarla su dirección sigue funcionando.
- [ ] La aplicación funciona sin clave secreta. Lint, tipos, pruebas y compilación terminan sin errores.
