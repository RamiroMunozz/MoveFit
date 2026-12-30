# Especificación de catalog-persistence

## Purpose

Define cómo se almacena el catálogo de MoveFit en una base de datos local y en un almacenamiento de archivos: qué pueden leer los visitantes y el acceso público, qué no pueden cambiar nunca, cómo se conservan los borradores y cómo se comporta la aplicación cuando la fuente de datos falla o no está configurada.

## Definiciones

- **Acceso público**: acceso a la base de datos o al almacenamiento de archivos con la credencial que es seguro exponer a los visitantes.
- **Acceso privilegiado**: acceso con una credencial secreta que elude las restricciones del acceso público.
- **Borrador**: un producto almacenado que todavía no está publicado. Puede estar incompleto.

Los términos "producto publicado", "variante activa" y "disponible" tienen el significado dado en `catalog-browsing`.

## Requirements

### Requirement: Catálogo respaldado por la base de datos

El listado y las páginas de categoría, subcategoría y detalle de producto MUST servirse desde la base de datos local. Un cambio en los datos almacenados del catálogo MUST aparecer en la siguiente solicitud, sin recompilar ni reiniciar la aplicación.

#### Scenario: Un cambio de datos aparece en la siguiente solicitud

- GIVEN la aplicación compilada se ejecuta contra la base de datos local
- WHEN se cambia en la base de datos el precio de un producto publicado y se vuelve a solicitar su página
- THEN se muestra el nuevo precio

#### Scenario: El cambio del estado de publicación surte efecto

- GIVEN un producto publicado que los visitantes pueden ver
- WHEN su estado cambia a archivado
- THEN la siguiente solicitud del listado no lo incluye
- AND su URL responde como no encontrada

### Requirement: Paridad entre fuentes de datos

La fuente de base de datos y la fuente en memoria MUST pasar la misma suite de pruebas de fuentes de datos. Ninguna expectativa de esa suite SHALL debilitarse ni omitirse para una fuente.

#### Scenario: Una suite, dos fuentes

- GIVEN la suite de pruebas de fuentes de datos
- WHEN se ejecuta contra la fuente en memoria y contra la fuente de base de datos
- THEN ambas ejecuciones pasan los mismos casos de prueba

### Requirement: Los valores del catálogo son datos

Las opciones, los valores de opción, las marcas, las subcategorías, las imágenes, el stock y el estado de publicación MUST almacenarse como datos. Agregar una marca, subcategoría, opción o valor de opción MUST NOT requerir un cambio de código ni de esquema. Los estados de publicación MUST ser exactamente `draft` (borrador), `published` (publicado) y `archived` (archivado). Las tres categorías principales MUST ser datos almacenados que la navegación lee de la fuente de datos.

#### Scenario: Los valores nuevos aparecen cambiando solo los datos

- GIVEN la aplicación en ejecución
- WHEN se almacenan una marca, una subcategoría, un nombre de opción y un valor de opción nuevos y un producto publicado los usa
- THEN el sitio los muestra sin cambiar el código ni recompilar

#### Scenario: Estado de publicación desconocido

- GIVEN un producto que se va a almacenar con un estado distinto de `draft`, `published` o `archived`
- WHEN se escribe con acceso privilegiado
- THEN la escritura se rechaza

### Requirement: Orden almacenado e identificadores estables

Las categorías, los productos, las variantes y las imágenes MUST tener cada uno una posición de presentación almacenada, y las lecturas MUST respetarla. Cada variante MUST tener un identificador que se mantenga igual entre lecturas y cuando la variante se desactiva. Una variante SHOULD desactivarse en lugar de eliminarse.

#### Scenario: La posición almacenada define el orden

- GIVEN productos cuyas posiciones almacenadas difieren de su orden alfabético y de inserción
- WHEN se solicita el listado
- THEN los productos aparecen en el orden de las posiciones

#### Scenario: Una variante desactivada conserva su identificador

- GIVEN una variante con un identificador conocido
- WHEN se desactiva y más tarde se vuelve a activar
- THEN tiene el mismo identificador

### Requirement: Integridad de los datos almacenados

El precio de una variante MUST ser un número entero y no negativo de centavos, y el stock MUST ser una cantidad entera y no negativa; los demás valores MUST rechazarse al almacenarlos. La subcategoría de un producto, cuando existe, MUST pertenecer a la categoría de ese producto, y una subcategoría MUST NOT tener subcategorías propias (un solo nivel es un supuesto de trabajo). Un producto publicado que incumple una regla del catálogo MUST NOT mostrarse en silencio con datos alterados.

#### Scenario: Precio o stock no válidos

- GIVEN un precio en centavos negativo o fraccionario, o una cantidad de stock negativa
- WHEN se escribe con acceso privilegiado
- THEN la escritura se rechaza

#### Scenario: Asignación de categoría no válida

- GIVEN un producto asignado a una subcategoría de otra categoría, o una subcategoría ubicada bajo otra subcategoría
- WHEN se escribe con acceso privilegiado
- THEN la escritura se rechaza

### Requirement: Almacenamiento de borradores

La base de datos MUST aceptar un borrador sin variantes, sin marca, sin subcategoría y sin imágenes. Un borrador MUST NOT ser visible para los visitantes. Los visitantes MUST NOT ver ningún producto que no tenga al menos una variante activa, sea cual sea su estado.

#### Scenario: Un borrador incompleto se almacena y queda oculto

- GIVEN un borrador sin variantes, marca, subcategoría ni imágenes
- WHEN se escribe con acceso privilegiado
- THEN la escritura tiene éxito
- AND está ausente del listado y de las páginas de categoría, y su URL responde como no encontrada

#### Scenario: Estado publicado sin una variante activa

- GIVEN un producto marcado como publicado sin ninguna variante activa
- WHEN un visitante recorre el catálogo o abre su URL
- THEN no se muestra y su URL responde como no encontrada

### Requirement: Restricción de lectura pública

La propia base de datos MUST limitar el acceso público a los productos publicados, sus variantes activas y sus registros de imagen. El filtrado del lado de la aplicación MUST NOT ser la única barrera. Una lectura con acceso público de borradores, productos archivados, variantes inactivas o datos que les pertenezcan MUST fallar o no devolver nada.

#### Scenario: Los productos ocultos no se pueden leer directamente

- GIVEN un borrador, un producto archivado y un producto publicado con solo variantes inactivas
- WHEN cada uno se consulta directamente con acceso público
- THEN cada consulta falla o no devuelve nada

#### Scenario: Los registros hijos ocultos no se pueden leer directamente

- GIVEN una variante inactiva de un producto publicado, y variantes y registros de imagen de un borrador
- WHEN se consultan directamente con acceso público
- THEN cada consulta falla o no devuelve nada

#### Scenario: Los datos publicados se pueden leer

- GIVEN un producto publicado con variantes activas e imágenes
- WHEN se consulta con acceso público
- THEN se devuelven el producto, sus variantes activas y sus registros de imagen

### Requirement: Protección del stock exacto

El acceso público MUST NOT poder obtener las cantidades exactas de stock, ni siquiera seleccionando, filtrando u ordenando por ellas. Aun así MUST obtener si cada variante activa está disponible.

#### Scenario: Se deniega la lectura del stock

- GIVEN una variante con una cantidad de stock distintiva
- WHEN se solicita su stock, o se usa como clave de filtro o de orden, con acceso público
- THEN la solicitud falla o no devuelve nada que revele la cantidad

#### Scenario: La disponibilidad sigue al stock

- GIVEN una variante con stock mayor que cero
- WHEN su stock se pone en cero con acceso privilegiado
- THEN el acceso público y la página del producto la informan como no disponible

### Requirement: Sin escrituras públicas

El acceso público MUST NOT crear, cambiar ni eliminar ningún registro del catálogo ni archivo de imagen almacenado.

#### Scenario: Se rechaza toda escritura

- GIVEN datos de catálogo publicados e imágenes almacenadas
- WHEN se intenta con acceso público una inserción, actualización, eliminación o subida, reemplazo o borrado de archivo sobre cada tipo de dato del catálogo
- THEN cada intento se rechaza o no afecta nada
- AND los datos almacenados no cambian

### Requirement: Acceso de la aplicación con privilegios mínimos

La aplicación MUST leer el catálogo con acceso público. MUST NOT usar una credencial privilegiada. Las credenciales privilegiadas SHALL usarse solo en los scripts locales de seed, demo y pruebas, y MUST NOT llegar al navegador del visitante.

#### Scenario: La aplicación funciona sin credencial privilegiada

- GIVEN una aplicación configurada sin ninguna credencial privilegiada
- WHEN un visitante recorre el catálogo
- THEN todas las páginas del catálogo funcionan

### Requirement: Almacenamiento de imágenes de productos

Las imágenes de productos MUST almacenarse en el almacenamiento de archivos local del proyecto, y un producto MUST referenciar cero o más de ellas en orden. Las imágenes de los productos publicados MUST poder verlas los visitantes. El acceso público MUST NOT poder descubrir las imágenes de borradores ni de productos archivados. Si la imagen de un producto así se puede abrir solo con su URL, la URL MUST NOT poder adivinarse y el límite MUST estar documentado.

#### Scenario: Se sirve una imagen almacenada

- GIVEN un producto publicado con una imagen almacenada
- WHEN se abren sus páginas
- THEN se muestra la imagen almacenada

#### Scenario: Las imágenes de un borrador no se pueden descubrir

- GIVEN un borrador con una imagen almacenada
- WHEN se listan o consultan con acceso público los registros de imagen y los archivos almacenados
- THEN nada identifica la imagen del borrador

#### Scenario: Falta el archivo de imagen

- GIVEN un producto publicado cuyo registro de imagen apunta a un archivo que no existe
- WHEN se abren sus páginas
- THEN las páginas responden con normalidad y siguen siendo utilizables
- AND el texto alternativo de la imagen está disponible

### Requirement: Fallo de la fuente de datos

Cuando no se puede leer la fuente de datos, una página del catálogo MUST responder con el estado HTTP 500 y una página de error en español sin detalles internos. Un fallo MUST NOT informarse como no encontrado ni como catálogo vacío, ni reemplazarse con otros datos. Un producto o una categoría desconocidos MUST seguir respondiendo con 404 cuando la fuente de datos funciona. El texto de la página de error MAY requerir JavaScript para mostrarse; el estado HTTP MUST ser correcto también sin JavaScript.

#### Scenario: Base de datos no disponible

- GIVEN una aplicación configurada cuya base de datos no se puede alcanzar
- WHEN un visitante abre el listado, una página de categoría o una URL de producto
- THEN el estado de la respuesta es 500 y se muestra una página de error en español
- AND no se muestra ningún producto de muestra

#### Scenario: Fallo frente a producto desconocido

- GIVEN la fuente de datos funciona
- WHEN un visitante abre la URL de un producto que no existe
- THEN el estado de la respuesta es 404, no 500

### Requirement: Configuración ausente

Cuando falta la configuración de la fuente de datos, las solicitudes del catálogo MUST fallar con un error. La aplicación MUST NOT recurrir a datos de muestra ni en memoria. La ausencia de configuración MUST NOT impedir la compilación.

#### Scenario: Sin configuración en tiempo de ejecución

- GIVEN una aplicación compilada sin configuración de la fuente de datos
- WHEN un visitante abre el listado
- THEN el estado de la respuesta es 500 con la página de error en español
- AND no se muestra ningún producto de muestra

#### Scenario: Sin configuración al compilar

- GIVEN no hay base de datos ni valores de configuración
- WHEN se compila la aplicación
- THEN la compilación tiene éxito

### Requirement: Datos iniciales ficticios

El repositorio MUST ofrecer datos iniciales, incluidas imágenes neutras, que preparen una base de datos local con el catálogo de muestra. Todos ellos MUST ser ficticios.

#### Scenario: Base de datos nueva

- GIVEN una base de datos local nueva
- WHEN se ejecuta la preparación documentada
- THEN el catálogo de muestra ficticio se puede recorrer
- AND no hay datos demo
