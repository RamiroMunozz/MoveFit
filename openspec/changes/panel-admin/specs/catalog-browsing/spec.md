# Delta de catalog-browsing

## MODIFIED Requirements

### Requirement: Organización del catálogo

El catálogo MUST tener las categorías principales que estén almacenadas, que el dueño administra; los datos de muestra incluyen "Suplementos", "Indumentaria" y "Accesorios". Una categoría principal MAY tener subcategorías; un solo nivel de subcategorías es un supuesto de trabajo. Cada producto MUST pertenecer a exactamente una categoría principal y MAY pertenecer a una subcategoría de esa categoría. Un producto sin opciones MUST tener exactamente una variante. Las variantes activas de un producto MUST NOT repetir la misma combinación de valores de opción.
(Antes: exactamente tres categorías principales.)

#### Scenario: El producto aparece en una sola categoría

- GIVEN un producto publicado en "Indumentaria"
- WHEN un visitante abre cada una de las páginas de categoría principal
- THEN el producto aparece solo en la página de "Indumentaria"

#### Scenario: Producto sin subcategoría

- GIVEN un producto publicado que pertenece a una categoría principal y a ninguna subcategoría
- WHEN un visitante recorre esa categoría
- THEN el producto se muestra allí y en ninguna página de subcategoría

#### Scenario: Categoría principal nueva o renombrada

- GIVEN una cuarta categoría principal almacenada que después se renombra
- WHEN un visitante abre la dirección que tenía antes del cambio de nombre
- THEN se muestra la categoría con el nombre nuevo

### Requirement: Detalle del producto

Cada producto publicado MUST tener una página de detalle con una URL estable que se pueda abrir directamente y compartir. La página MUST mostrar el nombre del producto, la marca cuando la tiene, la descripción, las imágenes, la categoría, la subcategoría cuando la tiene, los atributos cuando los tiene, y el precio y la disponibilidad de la variante seleccionada. Los atributos MUST mostrarse como nombre y valor, en el orden almacenado; sin atributos MUST NOT mostrarse un apartado vacío. Con varias imágenes, la página MUST mostrar inicialmente la primera y permitir que el visitante vea cada una de las demás, en el orden almacenado. Con una sola imagen, SHOULD omitir el control de selección de imagen. Sin imágenes MUST mostrar el marcador de posición neutro. El precio MUST ser el propio de la variante seleccionada, sin "Desde". La disponibilidad MUST mostrarse como "Disponible" o "Sin stock". Un producto agotado MUST conservar su página de detalle.
(Antes: el detalle no mostraba atributos.)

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

- GIVEN un producto publicado sin marca, subcategoría, atributos ni imagen
- WHEN un visitante abre su página de detalle
- THEN se muestra el marcador de posición sin etiquetas ni apartados vacíos

#### Scenario: Atributos

- GIVEN un producto publicado con los atributos "Material: algodón" y "Origen: Argentina"
- WHEN un visitante abre su página de detalle
- THEN ve ambos, en ese orden

### Requirement: Navegación del catálogo

La página de inicio MUST enlazar al catálogo. El listado y las páginas de categoría y de subcategoría MUST enlazar a todas las categorías principales y al listado completo, y esa navegación MUST seguir usable desde 360 píxeles CSS de ancho aunque haya más de tres categorías. Una página de categoría principal y sus páginas de subcategoría MUST enlazar a las subcategorías de esa categoría. Una página de detalle de producto MUST enlazar a su categoría, a su subcategoría cuando la tiene y al listado completo. Las categorías y subcategorías de la navegación MUST provenir de la fuente de datos, en el orden almacenado.
(Antes: la navegación cubría tres categorías fijas.)

#### Scenario: De la página de inicio a un producto

- GIVEN un visitante en la página de inicio
- WHEN solo sigue enlaces
- THEN puede llegar al listado, a cada categoría principal y a un detalle de producto

#### Scenario: Volver desde un producto

- GIVEN un visitante que abrió una URL de producto compartida
- WHEN usa el enlace de categoría de la página
- THEN se muestra la página de esa categoría

#### Scenario: Llegar a una subcategoría

- GIVEN una categoría principal con una subcategoría
- WHEN un visitante abre la página de la categoría y sigue el enlace de la subcategoría
- THEN se muestra la página de la subcategoría, con un enlace de regreso a su categoría superior

#### Scenario: Muchas categorías en el teléfono

- GIVEN seis categorías principales y un viewport de 360 píxeles CSS de ancho
- WHEN un visitante usa la navegación
- THEN puede llegar a cada una sin desplazamiento horizontal de la página

### Requirement: Aviso y contenido de los datos de muestra

Mientras haya datos demo cargados, el listado y las páginas de categoría, subcategoría y detalle de producto MUST mostrar un aviso visible en español que indique que los productos, los precios y la disponibilidad son de demostración, por ejemplo "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados." Sin datos demo, mientras haya productos de muestra visibles, MUST mostrar un aviso de que los productos y los precios son ejemplos. Cuando no hay datos demo ni productos de muestra visibles y hay productos del dueño publicados, MUST NOT mostrarse ninguno de los dos avisos. Todos los datos del repositorio MUST ser ficticios, MUST NOT usar marcas reales de terceros y MUST NOT hacer afirmaciones sobre salud o rendimiento, y sus imágenes MUST ser marcadores de posición neutros. Los datos demo MAY usar marcas reales y fotos de productos, y MUST NOT hacer afirmaciones sobre salud o rendimiento.
(Antes: sin datos demo siempre se mostraba el aviso de ejemplos.)

#### Scenario: Aviso en las páginas del catálogo

- GIVEN la aplicación con datos de muestra
- WHEN un visitante abre el listado, cualquier página de categoría o cualquier detalle de producto
- THEN el aviso de datos de muestra está visible

#### Scenario: Aviso de demostración

- GIVEN hay datos demo cargados
- WHEN un visitante abre el listado, cualquier página de categoría o subcategoría o cualquier detalle de producto
- THEN el aviso de demostración está visible

#### Scenario: Aviso después de la eliminación

- GIVEN se cargaron datos demo, se eliminaron y se restauraron los de muestra
- WHEN un visitante abre una página del catálogo
- THEN se muestra el aviso de datos de muestra en lugar del aviso de demostración

#### Scenario: Solo productos del dueño

- GIVEN los únicos productos publicados son los que cargó el dueño
- WHEN un visitante abre una página del catálogo
- THEN no se muestra ningún aviso de muestra ni de demostración

### Requirement: Cobertura de los datos de muestra

Los datos de muestra MUST incluir al menos un producto publicado en cada una de sus categorías principales, un producto con dos opciones, un producto sin opciones, un producto cuyas variantes difieran en precio, un producto sin ninguna variante disponible, una combinación de opciones faltante y un producto no publicado. MUST incluir además un producto con una marca ficticia y otro sin marca, una subcategoría con un producto publicado junto a un producto ubicado directamente en su categoría superior, un producto con varias imágenes neutras y un producto sin imágenes.
(Antes: exigía un producto en cada categoría principal, que eran siempre las de muestra.)

#### Scenario: Los comportamientos se pueden demostrar

- GIVEN la aplicación con datos de muestra
- WHEN se revisan el catálogo y sus productos de muestra
- THEN está presente cada uno de los casos enumerados
