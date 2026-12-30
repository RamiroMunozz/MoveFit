# Delta de catalog-persistence

## ADDED Requirements

### Requirement: Escritura exclusiva del dueño

La propia base de datos y el almacenamiento de archivos MUST permitir crear, cambiar o eliminar datos del catálogo, fotos y ventas solo al dueño, además de los comandos locales privilegiados. El control del lado de la aplicación MUST NOT ser la única barrera. El dueño MUST poder leer todos sus productos en cualquier estado, con stock, costo y ventas.

#### Scenario: El dueño opera con su sesión

- GIVEN la sesión del dueño
- WHEN guarda un producto, sube una foto y registra una venta
- THEN las tres operaciones se completan

#### Scenario: Usuario autenticado que no es el dueño

- GIVEN una cuenta autenticada que no es la del dueño
- WHEN lee o escribe directamente productos, stock, costos, fotos de borradores, ventas o sus operaciones de guardado
- THEN cada intento falla o no devuelve ni afecta nada

#### Scenario: Acceso público a las operaciones de guardado

- GIVEN el acceso público
- WHEN invoca directamente una operación de guardado, de venta o de anulación
- THEN se rechaza y no cambia nada

### Requirement: Protección del costo

El costo de los productos y el de los renglones de venta MUST poder leerlos solo el dueño. MUST NOT llegar a los visitantes, ni como contenido visible ni como datos de la página.

#### Scenario: Se deniega la lectura del costo

- GIVEN un producto publicado con un costo distintivo
- WHEN se solicita el costo, o se usa como filtro u orden, con acceso público o con una cuenta que no es la del dueño
- THEN la solicitud falla o no revela el valor

#### Scenario: El navegador del visitante no recibe el costo

- GIVEN el mismo producto
- WHEN un visitante carga su detalle y se inspecciona lo recibido
- THEN el costo no está presente

### Requirement: Ventas fuera del acceso público

El acceso público MUST NOT leer ni escribir ventas ni renglones.

#### Scenario: Consulta directa de ventas

- GIVEN ventas registradas
- WHEN se consultan con acceso público
- THEN la consulta falla o no devuelve nada

### Requirement: Guardado completo de operaciones

Guardar un producto con sus variantes, atributos e imágenes, y confirmar o anular una venta con su efecto en el stock, MUST completarse entero o no cambiar nada.

#### Scenario: Falla una parte del guardado

- GIVEN un guardado cuyo último elemento no es válido
- WHEN se ejecuta
- THEN no queda almacenado ningún cambio de la operación

## MODIFIED Requirements

### Requirement: Los valores del catálogo son datos

Las categorías principales, las opciones, los valores de opción, los atributos, las marcas, las subcategorías, las imágenes, el costo, el stock y el estado de publicación MUST almacenarse como datos. Agregar o renombrar una categoría, marca, subcategoría, opción, valor de opción o atributo MUST NOT requerir un cambio de código ni de esquema. Los estados de publicación MUST ser exactamente `draft` (borrador), `published` (publicado) y `archived` (archivado). Las categorías principales MUST ser datos almacenados que la navegación lee de la fuente de datos.
(Antes: las categorías principales eran tres y no había atributos ni costo.)

#### Scenario: Los valores nuevos aparecen cambiando solo los datos

- GIVEN la aplicación en ejecución
- WHEN se almacenan una categoría principal, una marca, una subcategoría, un atributo, un nombre de opción y un valor de opción nuevos y un producto publicado los usa
- THEN el sitio los muestra sin cambiar el código ni recompilar

#### Scenario: Estado de publicación desconocido

- GIVEN un producto que se va a almacenar con un estado distinto de `draft`, `published` o `archived`
- WHEN se escribe con acceso privilegiado
- THEN la escritura se rechaza

### Requirement: Restricción de lectura pública

La propia base de datos MUST limitar el acceso público a los productos publicados, sus variantes activas, sus atributos y sus registros de imagen. El filtrado del lado de la aplicación MUST NOT ser la única barrera. Una lectura con acceso público de borradores, productos archivados, variantes inactivas o datos que les pertenezcan MUST fallar o no devolver nada.
(Antes: no había atributos.)

#### Scenario: Los productos ocultos no se pueden leer directamente

- GIVEN un borrador, un producto archivado y un producto publicado con solo variantes inactivas
- WHEN cada uno se consulta directamente con acceso público
- THEN cada consulta falla o no devuelve nada

#### Scenario: Los registros hijos ocultos no se pueden leer directamente

- GIVEN una variante inactiva de un producto publicado, y variantes, atributos y registros de imagen de un borrador
- WHEN se consultan directamente con acceso público
- THEN cada consulta falla o no devuelve nada

#### Scenario: Los datos publicados se pueden leer

- GIVEN un producto publicado con variantes activas, atributos e imágenes
- WHEN se consulta con acceso público
- THEN se devuelven el producto, sus variantes activas, sus atributos y sus registros de imagen

### Requirement: Acceso de la aplicación con privilegios mínimos

La aplicación MUST leer el catálogo público con acceso público y MUST operar el panel con la sesión del dueño. MUST NOT usar una credencial privilegiada. Las credenciales privilegiadas SHALL usarse solo en los scripts locales de seed, demo, cuenta del dueño y pruebas, y MUST NOT llegar al navegador.
(Antes: la aplicación solo leía, con acceso público.)

#### Scenario: La aplicación funciona sin credencial privilegiada

- GIVEN una aplicación configurada sin ninguna credencial privilegiada
- WHEN un visitante recorre el catálogo y el dueño usa el panel
- THEN todas las páginas y operaciones funcionan
