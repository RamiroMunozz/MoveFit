# Delta de catalog-browsing

## MODIFIED Requirements

### Requirement: Organización del catálogo

El catálogo MUST tener exactamente tres categorías principales: "Suplementos", "Indumentaria" y "Accesorios". Una categoría principal MAY tener subcategorías; un solo nivel de subcategorías es un supuesto de trabajo. Cada producto MUST pertenecer a exactamente una categoría principal y MAY pertenecer a una subcategoría de esa categoría. Un producto sin opciones MUST tener exactamente una variante. Las variantes activas de un producto MUST NOT repetir la misma combinación de valores de opción.
(Antes: exactamente tres categorías, sin subcategorías.)

#### Scenario: El producto aparece en una sola categoría

- GIVEN un producto publicado en "Indumentaria"
- WHEN un visitante abre cada una de las tres páginas de categoría
- THEN el producto aparece solo en la página de "Indumentaria"

#### Scenario: Producto sin subcategoría

- GIVEN un producto publicado que pertenece a una categoría principal y a ninguna subcategoría
- WHEN un visitante recorre esa categoría
- THEN el producto se muestra allí y en ninguna página de subcategoría

### Requirement: Páginas de categoría

Cada categoría y cada subcategoría MUST tener su propia página con una URL estable que se pueda abrir directamente y compartir. Una página de categoría principal MUST mostrar los productos publicados de esa categoría, incluidos los de sus subcategorías. Una página de subcategoría MUST mostrar solo los productos publicados de esa subcategoría. Ambas MUST usar el mismo contenido por entrada que el listado e identificar la categoría por su nombre; una página de subcategoría MUST identificar además su categoría superior. Una categoría o subcategoría conocida sin productos publicados MUST mostrar un mensaje vacío en español y MUST NOT responder como no encontrada. Una subcategoría desconocida MUST responder como lo hace una categoría desconocida.
(Antes: solo las tres categorías tenían páginas, y cada una mostraba sus propios productos.)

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

#### Scenario: La categoría superior lista sus productos y los de sus subcategorías

- GIVEN un producto publicado directamente en "Indumentaria" y uno en cada una de dos de sus subcategorías
- WHEN un visitante abre la página de "Indumentaria"
- THEN los tres se muestran una sola vez, en el orden almacenado del catálogo

#### Scenario: La subcategoría lista solo sus propios productos

- GIVEN los mismos productos
- WHEN un visitante abre una página de subcategoría por su URL
- THEN solo se muestra el producto de esa subcategoría

#### Scenario: Subcategoría vacía o desconocida

- GIVEN una subcategoría sin productos publicados y una URL de una subcategoría que no existe
- WHEN un visitante abre cada una
- THEN la primera muestra un mensaje vacío en español con estado 200
- AND la segunda responde como no encontrada

### Requirement: Listado de productos

El catálogo MUST ofrecer un listado de todos los productos publicados. Cada entrada MUST mostrar el nombre del producto, el nombre de su marca cuando la tiene, una imagen, su precio de listado y, cuando el producto no está disponible, el texto "Sin stock". La imagen MUST ser la primera imagen del producto según el orden almacenado, o el marcador de posición neutro cuando no tiene ninguna. Un producto sin marca MUST NOT mostrar texto de marca ni una etiqueta vacía. Cada entrada MUST llevar a la página de detalle de ese producto. El orden de los productos MUST ser el mismo entre visitas mientras los datos no cambien.
(Antes: las entradas no tenían marca y siempre usaban una imagen de marcador de posición.)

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

#### Scenario: Marca y primera imagen

- GIVEN un producto publicado con una marca y dos imágenes
- WHEN un visitante abre el listado
- THEN su entrada muestra el nombre de la marca y la primera imagen

#### Scenario: Sin marca, subcategoría ni imagen

- GIVEN un producto publicado sin marca, subcategoría ni imagen
- WHEN un visitante abre el listado
- THEN su entrada muestra el marcador de posición y ninguna etiqueta de marca

### Requirement: Detalle del producto

Cada producto publicado MUST tener una página de detalle con una URL estable que se pueda abrir directamente y compartir. La página MUST mostrar el nombre del producto, la marca cuando la tiene, la descripción, las imágenes, la categoría, la subcategoría cuando la tiene, y el precio y la disponibilidad de la variante seleccionada. Con varias imágenes, la página MUST mostrar inicialmente la primera y permitir que el visitante vea cada una de las demás, en el orden almacenado. Con una sola imagen, SHOULD omitir el control de selección de imagen. Sin imágenes MUST mostrar el marcador de posición neutro. El precio MUST ser el propio de la variante seleccionada, sin "Desde". La disponibilidad MUST mostrarse como "Disponible" o "Sin stock". Un producto agotado MUST conservar su página de detalle.
(Antes: una sola imagen de marcador de posición, sin marca ni subcategoría.)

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

#### Scenario: Galería de imágenes

- GIVEN un producto publicado con tres imágenes
- WHEN un visitante abre su página y elige la tercera imagen
- THEN la primera imagen se mostró inicialmente y la tercera se muestra tras la elección
- AND la variante seleccionada no cambia

#### Scenario: Datos opcionales ausentes

- GIVEN un producto publicado sin marca, subcategoría ni imagen
- WHEN un visitante abre su página de detalle
- THEN se muestra el marcador de posición sin ninguna etiqueta de marca ni subcategoría vacía

### Requirement: Navegación del catálogo

La página de inicio MUST enlazar al catálogo. El listado y las páginas de categoría y de subcategoría MUST enlazar a las tres categorías principales y al listado completo. Una página de categoría principal y sus páginas de subcategoría MUST enlazar a las subcategorías de esa categoría. Una página de detalle de producto MUST enlazar a su categoría, a su subcategoría cuando la tiene y al listado completo. Las categorías y subcategorías de la navegación MUST provenir de la fuente de datos, en el orden almacenado.
(Antes: la navegación cubría solo las tres categorías.)

#### Scenario: De la página de inicio a un producto

- GIVEN un visitante en la página de inicio
- WHEN solo sigue enlaces
- THEN puede llegar al listado, a cada una de las tres categorías y a un detalle de producto

#### Scenario: Volver desde un producto

- GIVEN un visitante que abrió una URL de producto compartida
- WHEN usa el enlace de categoría de la página
- THEN se muestra la página de esa categoría

#### Scenario: Llegar a una subcategoría

- GIVEN una categoría principal con una subcategoría
- WHEN un visitante abre la página de la categoría y sigue el enlace de la subcategoría
- THEN se muestra la página de la subcategoría, con un enlace de regreso a su categoría superior

### Requirement: Navegación accesible

Las páginas del catálogo MUST declarar el español como idioma. Todos los enlaces, la selección de variantes y la selección de imágenes MUST poder operarse solo con el teclado, con un indicador de foco visible. Cada grupo de selección MUST exponer a las tecnologías de asistencia el nombre de su opción, y cada valor su estado de seleccionado y de no seleccionable. Cada control de selección de imagen MUST tener un nombre accesible en español y exponer qué imagen está seleccionada. Los cambios de precio y disponibilidad tras una selección MUST anunciarse a los lectores de pantalla. Ningún estado SHALL transmitirse solo mediante el color. Cada imagen de producto MUST tener un texto alternativo en español que identifique el producto.
(Antes: no había selección de imágenes que operar.)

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

#### Scenario: Galería solo con teclado

- GIVEN un producto con varias imágenes y un visitante que usa solo el teclado
- WHEN se desplaza a los controles de imagen y elige otra imagen
- THEN se muestra esa imagen, se expone el estado seleccionado y el foco sigue visible
- AND el texto alternativo de la imagen identifica el producto

### Requirement: Aviso y contenido de los datos de muestra

El listado y las páginas de categoría, subcategoría y detalle de producto MUST mostrar un aviso visible en español. Todos los datos del repositorio MUST ser ficticios, MUST NOT usar marcas reales de terceros y MUST NOT hacer afirmaciones sobre salud o rendimiento, y sus imágenes MUST ser marcadores de posición neutros. Mientras no haya datos demo cargados, el aviso MUST indicar que los productos y los precios son ejemplos. Mientras haya datos demo cargados, el aviso MUST indicar que los productos, los precios y la disponibilidad son de demostración, por ejemplo "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados." Los datos demo MAY usar marcas reales y fotos de productos, y MUST NOT hacer afirmaciones sobre salud o rendimiento.
(Antes: un único aviso de muestra; todo el contenido del catálogo debía ser ficticio y con imágenes de marcador de posición.)

#### Scenario: Aviso en las páginas del catálogo

- GIVEN la aplicación con datos de muestra
- WHEN un visitante abre el listado, cualquier página de categoría o cualquier detalle de producto
- THEN el aviso de datos de muestra está visible

#### Scenario: Aviso de demostración

- GIVEN hay datos demo cargados
- WHEN un visitante abre el listado, cualquier página de categoría o subcategoría o cualquier detalle de producto
- THEN el aviso de demostración está visible

#### Scenario: Aviso después de la eliminación

- GIVEN se cargaron datos demo y luego se eliminaron
- WHEN un visitante abre una página del catálogo
- THEN se muestra el aviso de datos de muestra en lugar del aviso de demostración

### Requirement: Cobertura de los datos de muestra

Los datos de muestra MUST incluir al menos un producto publicado en cada categoría principal, un producto con dos opciones, un producto sin opciones, un producto cuyas variantes difieran en precio, un producto sin ninguna variante disponible, una combinación de opciones faltante y un producto no publicado. MUST incluir además un producto con una marca ficticia y otro sin marca, una subcategoría con un producto publicado junto a un producto ubicado directamente en su categoría superior, un producto con varias imágenes neutras y un producto sin imágenes.
(Antes: no había casos de marca, subcategoría ni imágenes.)

#### Scenario: Los comportamientos se pueden demostrar

- GIVEN la aplicación con datos de muestra
- WHEN se revisan el catálogo y sus productos de muestra
- THEN está presente cada uno de los casos enumerados
