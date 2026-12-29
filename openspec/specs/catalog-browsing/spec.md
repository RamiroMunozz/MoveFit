# Especificación de catalog-browsing

## Purpose

Define cómo un visitante recorre el catálogo público de MoveFit: el listado de productos, las páginas de categoría y el detalle del producto, con variantes, precios en pesos argentinos (ARS) y disponibilidad. En esta etapa el catálogo contiene datos de muestra ficticios.

## Definiciones

- **Producto publicado**: un producto marcado como publicado que tiene al menos una variante activa. Para los visitantes solo existen los productos publicados.
- **Variante activa**: una variante que se ofrece a los visitantes. Una variante inactiva no existe para ellos.
- **Disponible**: una variante activa con stock mayor que cero está disponible. Un producto publicado está disponible cuando al menos una de sus variantes activas está disponible.
- **Opción**: una elección con nombre que distingue variantes, como sabor, peso, talle o color. Un producto tiene cero, una o dos opciones, en un orden definido.

## Requirements

### Requirement: Organización del catálogo

El catálogo MUST tener exactamente tres categorías, sin subcategorías: "Suplementos", "Indumentaria" y "Accesorios". Cada producto MUST pertenecer a exactamente una de ellas. Un producto sin opciones MUST tener exactamente una variante. Las variantes activas de un producto MUST NOT repetir la misma combinación de valores de opción.

#### Scenario: El producto aparece en una sola categoría

- GIVEN un producto publicado en "Indumentaria"
- WHEN un visitante abre cada una de las tres páginas de categoría
- THEN el producto aparece solo en la página de "Indumentaria"

### Requirement: Visibilidad de productos y variantes

Solo los productos publicados SHALL mostrarse en el listado, las páginas de categoría y el detalle del producto. Un producto que no está publicado, o que no tiene ninguna variante activa, MUST tratarse como inexistente. Las variantes inactivas MUST NOT mostrarse y MUST NOT afectar los precios, los valores de opción ni la disponibilidad.

#### Scenario: Un producto no publicado queda oculto

- GIVEN un producto que no está publicado
- WHEN un visitante abre el listado y la página de la categoría del producto
- THEN el producto no se muestra

#### Scenario: Producto con solo variantes inactivas

- GIVEN un producto marcado como publicado cuyas variantes están todas inactivas
- WHEN un visitante recorre el catálogo o abre la URL del producto
- THEN el producto no figura en el listado
- AND la URL responde como no encontrada

#### Scenario: Se ignora una variante inactiva

- GIVEN un producto publicado cuya variante más barata está inactiva
- WHEN un visitante lo ve en el listado y en el detalle
- THEN no aparecen ni el precio ni los valores de opción de la variante inactiva

### Requirement: Listado de productos

El catálogo MUST ofrecer un listado de todos los productos publicados. Cada entrada MUST mostrar el nombre del producto, una imagen, su precio de listado y, cuando el producto no está disponible, el texto "Sin stock". Cada entrada MUST llevar a la página de detalle de ese producto. El orden de los productos MUST ser el mismo entre visitas mientras los datos no cambien.

#### Scenario: Un visitante abre el listado

- GIVEN productos publicados en varias categorías
- WHEN un visitante abre el listado
- THEN se muestra cada producto publicado con su nombre, imagen y precio
- AND cada entrada lleva al detalle de su producto

#### Scenario: Listado sin productos

- GIVEN no hay productos publicados
- WHEN un visitante abre el listado
- THEN un mensaje en español indica que no hay productos para mostrar
- AND la respuesta no es un error

### Requirement: Páginas de categoría

Cada categoría MUST tener su propia página con una URL estable que se pueda abrir directamente y compartir. Una página de categoría MUST mostrar solo los productos publicados de esa categoría, con el mismo contenido por entrada que el listado, y MUST identificar la categoría por su nombre. Una categoría conocida sin productos publicados MUST mostrar un mensaje vacío en español y MUST NOT responder como no encontrada.

#### Scenario: Abrir una URL de categoría compartida

- GIVEN la URL de la página de "Suplementos"
- WHEN un visitante la abre directamente, sin haber visitado otra página
- THEN la página lleva el título de "Suplementos"
- AND muestra solo los productos publicados de esa categoría

#### Scenario: Categoría sin productos publicados

- GIVEN una categoría cuyos productos están todos sin publicar o que no tiene ninguno
- WHEN un visitante abre su página
- THEN se muestra un mensaje vacío en español
- AND la navegación al resto del catálogo sigue disponible

### Requirement: Presentación de precios en ARS

Los precios MUST mostrarse en pesos argentinos con el formato de Argentina: signo de peso, "." como separador de miles, "," como separador decimal y dos decimales. Los precios MUST guardarse como cantidades enteras y no negativas de centavos, y el valor mostrado MUST ser exactamente igual al monto almacenado. Un precio que no sea una cantidad entera y no negativa de centavos MUST rechazarse y no mostrarse nunca.

#### Scenario: Formato argentino

- GIVEN una variante con un precio de 1250050 centavos
- WHEN se muestra su precio
- THEN se lee como 12.500,50 pesos con el signo de peso

#### Scenario: Precio no válido

- GIVEN un precio negativo o con una fracción de centavo
- WHEN el catálogo lo procesa
- THEN se rechaza

### Requirement: Precio en el listado

El precio de una entrada del listado MUST obtenerse de las variantes disponibles del producto. Cuando el producto no está disponible, MUST obtenerse de todas sus variantes activas. Si las variantes consideradas comparten un mismo precio, MUST mostrarse ese precio solo. Si difieren, MUST mostrarse el más bajo precedido de "Desde". MUST NOT mostrarse un rango de precios.

#### Scenario: Variantes con precios distintos

- GIVEN un producto con variantes disponibles a 10.000 y 12.000 pesos
- WHEN se muestra en un listado
- THEN la entrada muestra "Desde" seguido del precio de 10.000 pesos

#### Scenario: Todas las variantes comparten un precio

- GIVEN un producto cuyas variantes disponibles cuestan todas 8.000 pesos
- WHEN se muestra en un listado
- THEN se muestra el precio de 8.000 pesos sin "Desde"

#### Scenario: La variante más barata está sin stock

- GIVEN un producto con una variante de 9.000 pesos sin stock y una variante de 11.000 pesos con stock
- WHEN se muestra en un listado
- THEN se muestra el precio de 11.000 pesos sin "Desde"

#### Scenario: Todas las variantes están sin stock

- GIVEN un producto cuyas variantes activas cuestan 9.000 y 11.000 pesos y ninguna tiene stock
- WHEN se muestra en un listado
- THEN la entrada muestra "Desde" seguido del precio de 9.000 pesos
- AND queda marcada con "Sin stock"

### Requirement: Detalle del producto

Cada producto publicado MUST tener una página de detalle con una URL estable que se pueda abrir directamente y compartir. La página MUST mostrar el nombre, la descripción, la imagen y la categoría del producto, y el precio y la disponibilidad de la variante seleccionada. El precio MUST ser el propio de esa variante, sin "Desde". La disponibilidad MUST mostrarse como "Disponible" o "Sin stock". Un producto agotado MUST conservar su página de detalle.

#### Scenario: Abrir una URL de producto compartida

- GIVEN la URL de un producto publicado
- WHEN un visitante la abre directamente
- THEN se muestran su nombre, descripción, imagen, precio y disponibilidad

#### Scenario: Todas las variantes están sin stock

- GIVEN un producto publicado sin ninguna variante disponible
- WHEN un visitante abre su página de detalle
- THEN la página se sirve con un precio y "Sin stock"
- AND sus valores de opción todavía se pueden seleccionar

#### Scenario: Producto con una única variante predeterminada

- GIVEN un producto publicado sin opciones
- WHEN un visitante abre su página de detalle
- THEN no se muestra ningún control de selección de variante
- AND se muestran el precio y la disponibilidad de su variante

### Requirement: Selección de variantes

En un producto con opciones, la página de detalle MUST permitir que el visitante seleccione un valor para cada opción, mostrando el nombre de la opción y solo los valores que usan las variantes activas. Al seleccionar un valor MUST actualizarse el precio y la disponibilidad mostrados según la variante resultante. Una combinación que existe pero no tiene stock MUST seguir siendo seleccionable y mostrar "Sin stock". Un valor de opción MAY etiquetarse como "Sin stock" solo cuando ninguna variante activa a la que puede conducir está disponible: cualquier variante con ese valor en la primera opción, o la variante que lo combina con el primer valor seleccionado en el caso de la segunda opción.

#### Scenario: La selección actualiza precio y disponibilidad

- GIVEN un producto cuyas variantes difieren en precio y stock
- WHEN el visitante selecciona otro valor de opción
- THEN el precio y la disponibilidad cambian a los de la variante recién seleccionada

#### Scenario: Seleccionar una variante sin stock

- GIVEN una variante existente sin stock
- WHEN el visitante la selecciona
- THEN se muestran su precio y "Sin stock"

#### Scenario: Valor con stock en otra combinación

- GIVEN un sabor sin stock en el peso seleccionado pero con stock en otro peso
- WHEN el visitante ve las opciones de sabor
- THEN ese sabor no lleva la etiqueta "Sin stock"

### Requirement: Selección inicial de variante

Al abrir una página de detalle, MUST quedar seleccionada la primera variante disponible según el orden de variantes definido para el producto. Si ninguna está disponible, MUST seleccionarse la primera variante activa. No se exige que una URL de producto compartida conserve la selección de otro visitante.

#### Scenario: La primera variante está sin stock

- GIVEN un producto cuya primera variante activa no tiene stock y cuya segunda sí
- WHEN un visitante abre su página de detalle
- THEN la segunda variante queda seleccionada y se muestra como "Disponible"

#### Scenario: Ninguna variante está disponible

- GIVEN un producto sin ninguna variante disponible
- WHEN un visitante abre su página de detalle
- THEN queda seleccionada su primera variante activa

### Requirement: Combinaciones de opciones inexistentes

La página MUST tener siempre seleccionada una variante activa existente. Todos los valores de la primera opción MUST poder seleccionarse. Un valor de la segunda opción que no se combina con el primer valor seleccionado MUST mostrarse como no seleccionable. Cuando un cambio del primer valor vuelve imposible el segundo valor seleccionado, la página MUST seleccionar la primera variante disponible con el nuevo primer valor, o la primera activa si ninguna está disponible.

#### Scenario: No se puede seleccionar una combinación faltante

- GIVEN un producto con las variantes "S / Negro", "S / Azul" y "M / Negro"
- WHEN el visitante tiene seleccionado "M"
- THEN "Azul" se muestra como no seleccionable
- AND "S" sigue siendo seleccionable

#### Scenario: La selección se ajusta a una combinación existente

- GIVEN el mismo producto con "S / Azul" seleccionado
- WHEN el visitante selecciona "M"
- THEN queda seleccionada "M / Negro"
- AND se muestran su precio y disponibilidad

### Requirement: El stock exacto no se divulga

El catálogo MUST comunicar únicamente si una variante o un producto está disponible. Las cantidades exactas de stock MUST NOT enviarse al navegador del visitante, ni como contenido visible ni como datos de la página.

#### Scenario: Inspeccionar lo que recibe el navegador

- GIVEN una variante con una cantidad de stock distintiva
- WHEN un visitante carga su página de detalle y se inspeccionan el contenido y los datos recibidos
- THEN la cantidad no está presente
- AND solo se indica la disponibilidad

### Requirement: Respuestas de página no encontrada

Una URL de una categoría desconocida, de un producto desconocido o de un producto no publicado MUST responder con el estado HTTP 404 y una página en español que ofrezca una forma de volver al catálogo. La respuesta MUST NOT revelar si existe un producto no publicado.

#### Scenario: Producto o categoría desconocidos

- GIVEN ningún producto ni categoría coincide con una URL
- WHEN un visitante la abre
- THEN el estado de la respuesta es 404
- AND se muestra una página de no encontrado en español con un enlace al catálogo

#### Scenario: Producto no publicado por URL directa

- GIVEN un producto que no está publicado
- WHEN un visitante abre su URL
- THEN la respuesta es la misma respuesta de no encontrado que para un producto desconocido

### Requirement: Navegación del catálogo

La página de inicio MUST enlazar al catálogo. El listado y las páginas de categoría MUST enlazar a las tres categorías y al listado completo. Una página de detalle de producto MUST enlazar a su categoría y al listado completo.

#### Scenario: De la página de inicio a un producto

- GIVEN un visitante en la página de inicio
- WHEN solo sigue enlaces
- THEN puede llegar al listado, a cada una de las tres categorías y a un detalle de producto

#### Scenario: Volver desde un producto

- GIVEN un visitante que abrió una URL de producto compartida
- WHEN usa el enlace de categoría de la página
- THEN se muestra la página de esa categoría

### Requirement: Aviso y contenido de los datos de muestra

El listado, las páginas de categoría y las de detalle de producto MUST mostrar un aviso visible en español que indique que los productos y los precios son ejemplos. Los productos de muestra MUST ser ficticios, MUST NOT usar marcas reales de terceros y MUST NOT hacer afirmaciones sobre salud o rendimiento. Las imágenes MUST ser marcadores de posición neutros.

#### Scenario: Aviso en las páginas del catálogo

- GIVEN la aplicación con datos de muestra
- WHEN un visitante abre el listado, cualquier página de categoría o cualquier detalle de producto
- THEN el aviso de datos de muestra está visible

### Requirement: Cobertura de los datos de muestra

Los datos de muestra MUST incluir al menos un producto publicado en cada categoría, un producto con dos opciones, un producto sin opciones, un producto cuyas variantes difieran en precio, un producto sin ninguna variante disponible, una combinación de opciones faltante y un producto no publicado.

#### Scenario: Los comportamientos se pueden demostrar

- GIVEN la aplicación con datos de muestra
- WHEN se revisan el catálogo y sus productos de muestra
- THEN está presente cada uno de los casos enumerados

### Requirement: Navegación accesible

Las páginas del catálogo MUST declarar el español como idioma. Todos los enlaces y la selección de variantes MUST poder operarse solo con el teclado, con un indicador de foco visible. Cada grupo de selección MUST exponer a las tecnologías de asistencia el nombre de su opción, y cada valor su estado de seleccionado y de no seleccionable. Los cambios de precio y disponibilidad tras una selección MUST anunciarse a los lectores de pantalla. Ningún estado SHALL transmitirse solo mediante el color. Cada imagen de producto MUST tener un texto alternativo en español que identifique el producto.

#### Scenario: Selección de variantes solo con teclado

- GIVEN un producto con opciones y un visitante que usa solo el teclado
- WHEN se desplaza a un grupo de opciones y elige otro valor
- THEN cambia la selección y se actualizan el precio y la disponibilidad
- AND la posición del foco sigue visible

#### Scenario: Información para lectores de pantalla

- GIVEN una página de detalle de un producto con opciones
- WHEN se inspeccionan sus controles y su imagen mediante el árbol de accesibilidad
- THEN cada grupo tiene el nombre de su opción y cada valor informa su estado
- AND la imagen tiene un texto alternativo
- AND las actualizaciones de precio y disponibilidad se anuncian

### Requirement: Usabilidad en móviles

La página de inicio y las páginas del catálogo MUST poder usarse en un viewport de 360 píxeles CSS de ancho: el contenido MUST caber sin desplazamiento horizontal, y los enlaces y controles de variante usados para navegar o seleccionar SHOULD medir al menos 24 por 24 píxeles CSS.

#### Scenario: Recorrido en una pantalla angosta

- GIVEN un viewport de 360 píxeles CSS de ancho
- WHEN un visitante navega desde la página de inicio hasta un producto y selecciona una variante
- THEN ninguna página requiere desplazamiento horizontal
- AND cada paso se puede completar con toques

### Requirement: Datos del catálogo actualizados

Las páginas del catálogo MUST mostrar los datos tal como están en el momento en que se solicita la página, no como estaban cuando se compiló la aplicación. Compilar la aplicación MUST NOT requerir una base de datos ni un secreto.

#### Scenario: Las páginas no quedan fijadas al compilar

- GIVEN una compilación de producción hecha sin base de datos ni secretos
- WHEN se inspecciona el informe de rutas de la compilación
- THEN las páginas de listado, categoría y detalle de producto figuran como renderizadas en cada solicitud

### Requirement: Comportamiento del catálogo independiente de la fuente

El comportamiento de esta especificación MUST NOT depender de dónde se almacenan los datos del catálogo. Las expectativas sobre una fuente de datos del catálogo MUST poder verificarse con pruebas automatizadas que no dependan de la fuente actual en memoria, de modo que otra fuente pueda verificarse con las mismas pruebas.

#### Scenario: Verificar una fuente de datos

- GIVEN la suite de pruebas de fuentes de datos
- WHEN se ejecuta contra la fuente en memoria
- THEN todas las pruebas pasan
- AND ninguna prueba depende de detalles propios de esa fuente
