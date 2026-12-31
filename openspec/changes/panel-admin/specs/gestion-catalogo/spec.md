# Especificación de gestion-catalogo

## Purpose

Define cómo el dueño carga y mantiene desde el panel sus productos, opciones, variantes, atributos, precio, costo, stock, fotos, estados, categorías y marcas, sin tocar código.

## Definiciones

- **Opción**, **variante activa** y **disponible**: con el significado dado en `catalog-browsing`.
- **Atributo**: un dato informativo de un producto, formado por un nombre y un valor (por ejemplo, "Material: algodón"). No genera variantes ni tiene stock.
- **Precio** y **costo**: un único monto de cada uno por producto, que el dueño escribe en pesos enteros.

## Requirements

### Requirement: Listado de productos del panel

El panel MUST listar todos los productos, en cualquier estado, con su nombre, su estado (borrador, publicado o archivado) y su stock, que es la suma del stock de sus variantes activas. Cada entrada MUST permitir abrir el producto para editarlo. Un producto creado en el panel MUST aparecer antes que los anteriores, en el panel y en la tienda, y editarlo MUST NOT cambiar su lugar.

El listado MUST permitir buscar por nombre, con coincidencia parcial y sin distinguir mayúsculas ni acentos, conservando el orden. Lo escrito MUST tratarse como un valor y MUST NOT interpretarse. Cuando nada coincide, el panel MUST decirlo y permitir borrar la búsqueda. La búsqueda de la tienda no forma parte de este requisito.

#### Scenario: Productos en distintos estados

- GIVEN un borrador, un producto publicado y uno archivado
- WHEN el dueño abre el listado del panel
- THEN ve los tres con su estado y su stock

#### Scenario: Producto recién creado

- GIVEN productos ya cargados
- WHEN el dueño crea otro y lo publica
- THEN aparece primero en el listado del panel y en la tienda
- AND sigue en ese lugar después de editarlo

#### Scenario: Buscar por nombre

- GIVEN los productos "Botella térmica" y "Remera"
- WHEN el dueño busca "TERMICA"
- THEN ve solo "Botella térmica", con su estado y su stock

#### Scenario: Búsqueda sin resultados

- GIVEN productos cargados
- WHEN el dueño busca un texto que ningún nombre contiene
- THEN ve un mensaje en español y puede borrar la búsqueda para ver todos

#### Scenario: Sin productos

- GIVEN no hay productos
- WHEN el dueño abre el listado del panel
- THEN ve un mensaje vacío en español y la forma de crear el primero

### Requirement: Creación y edición de productos

El dueño MUST poder crear y editar un producto con nombre, descripción, categoría, subcategoría opcional, marca opcional, precio, costo y stock. Todo producto MUST nacer como borrador. El guardado MUST ser completo o no ocurrir. Los datos no válidos MUST rechazarse con un mensaje en español que identifique el campo, sin perder lo ya escrito. El dueño MUST NOT tener que escribir la dirección web: se genera sola, es única y MUST NOT cambiar al editar el producto.

#### Scenario: Alta de un borrador

- GIVEN el dueño en el panel
- WHEN crea un producto con nombre y categoría
- THEN se guarda como borrador y los visitantes no lo ven

#### Scenario: Dato no válido

- GIVEN un formulario con varios datos completos
- WHEN se intenta guardar con un precio negativo, con decimales o no numérico
- THEN se rechaza e indica el campo
- AND no se guarda nada y los demás datos siguen en el formulario

#### Scenario: Nombres repetidos

- GIVEN un producto existente
- WHEN se crea otro con el mismo nombre
- THEN ambos se guardan con direcciones web distintas

### Requirement: Publicar, archivar y restaurar

Publicar MUST ser una acción aparte de guardar y MUST exigir que el producto cumpla las reglas del catálogo, incluidos precio y al menos una variante activa; si no las cumple, MUST decir qué falta. Las fotos y el costo MUST NOT ser obligatorios para publicar. El dueño MUST poder archivar un producto y restaurarlo como borrador. Los productos MUST NOT poder borrarse desde el panel. Un guardado que dejaría a un producto publicado fuera de las reglas MUST rechazarse.

#### Scenario: Publicar un producto completo

- GIVEN un borrador que cumple las reglas
- WHEN el dueño lo publica
- THEN la siguiente solicitud del catálogo lo muestra

#### Scenario: Publicar un producto incompleto

- GIVEN un borrador sin precio
- WHEN el dueño intenta publicarlo
- THEN se rechaza indicando que falta el precio y sigue como borrador

#### Scenario: Archivar y restaurar

- GIVEN un producto publicado
- WHEN el dueño lo archiva
- THEN los visitantes dejan de verlo
- AND al restaurarlo queda como borrador hasta que lo publique de nuevo

### Requirement: Opciones, variantes y stock

Un producto MUST tener cero, una o dos opciones con nombre, en orden, cada una con valores no repetidos elegidos o escritos por el dueño. Cada variante MUST corresponder a una combinación de valores y tener su propio stock, entero y no negativo, y su estado activo o inactivo. Un producto sin opciones MUST tener exactamente una variante. El dueño MUST poder dejar combinaciones sin ofrecer. Editar opciones o valores MUST conservar la identidad y el stock de las variantes que no cambian. Las variantes que dejan de ofrecerse MUST desactivarse y MUST NOT borrarse.

#### Scenario: Producto con dos opciones

- GIVEN un producto con las opciones "Talle" (S, M) y "Color" (Negro, Azul)
- WHEN el dueño carga stock en tres combinaciones y desactiva la cuarta
- THEN la tienda ofrece solo las tres y refleja la disponibilidad de cada una

#### Scenario: Agregar un valor no altera las variantes existentes

- GIVEN variantes con stock cargado
- WHEN el dueño agrega el talle "L"
- THEN las variantes anteriores conservan su identidad y su stock

#### Scenario: Quitar un valor

- GIVEN un valor usado por variantes, con ventas registradas
- WHEN el dueño quita ese valor
- THEN sus variantes quedan desactivadas y el historial de ventas no cambia

#### Scenario: Tercera opción o valor repetido

- GIVEN un producto con dos opciones
- WHEN se intenta agregar una tercera opción o repetir un valor
- THEN se rechaza con un mensaje en español

### Requirement: Precio y costo por producto

El precio MUST ser un solo monto por producto, en pesos enteros y no negativo, que se aplica a todas sus variantes, sin importar sabor ni talle. El costo MUST ser un solo monto por producto, en pesos enteros y no negativo, opcional y visible solo para el dueño.

#### Scenario: El precio se aplica a todas las variantes

- GIVEN un producto con varias variantes
- WHEN el dueño guarda el precio 15000
- THEN todas sus variantes quedan a 15.000 pesos

#### Scenario: Producto con precios distintos ya cargados

- GIVEN un producto cuyas variantes tienen precios distintos
- WHEN el dueño lo edita
- THEN el panel indica que difieren y no los unifica sin que él ingrese el precio

#### Scenario: Costo sin cargar

- GIVEN un producto sin costo
- WHEN el dueño lo guarda y lo publica
- THEN ambas operaciones se completan y el costo figura como no cargado, no como cero

### Requirement: Atributos informativos

El dueño MUST poder agregar, editar, ordenar y quitar atributos sin un límite fijo de cantidad. Cada atributo MUST tener nombre y valor no vacíos, y un producto MUST NOT repetir el nombre de un atributo. Los atributos MUST NOT generar variantes.

#### Scenario: Atributos guardados en orden

- GIVEN un producto sin atributos
- WHEN el dueño agrega "Material: algodón" y "Origen: Argentina"
- THEN se guardan en ese orden y el stock y las variantes no cambian

#### Scenario: Atributo incompleto o repetido

- GIVEN un producto con el atributo "Material"
- WHEN se intenta agregar otro "Material" o uno sin valor
- THEN se rechaza con un mensaje en español

### Requirement: Fotos del producto

El dueño MUST poder subir varias fotos por producto, ordenarlas, editar su texto alternativo y quitarlas. La foto guardada MUST quedar reducida de tamaño y sin la ubicación ni otros metadatos del original. El texto alternativo MUST generarse solo a partir del producto y MUST NOT quedar vacío. MUST haber un máximo de fotos por producto, informado al dueño. Un archivo que no se puede usar MUST rechazarse con un mensaje claro sin afectar las fotos existentes. Quitar una foto MUST NOT afectar a otro producto que use el mismo archivo.

#### Scenario: Subir desde el teléfono

- GIVEN una foto grande con datos de ubicación
- WHEN el dueño la sube a un producto
- THEN se muestra en el panel, reducida y sin ubicación
- AND tiene un texto alternativo que identifica el producto

#### Scenario: Ordenar

- GIVEN un producto publicado con dos fotos
- WHEN el dueño pone la segunda primero
- THEN la tienda la usa como imagen principal

#### Scenario: Archivo no admitido o límite alcanzado

- GIVEN un producto
- WHEN se sube un archivo que no es una imagen admitida o que supera el máximo de fotos
- THEN se rechaza con un mensaje en español y las fotos existentes no cambian

#### Scenario: Foto compartida

- GIVEN dos productos que usan el mismo archivo de imagen
- WHEN el dueño la quita de uno
- THEN el otro la sigue mostrando

### Requirement: Vista previa de borradores

El dueño MUST poder ver un producto en borrador tal como se vería publicado, con fotos, opciones, atributos, precio y disponibilidad. La vista previa y las fotos de un borrador MUST ser accesibles solo para el dueño y MUST NOT guardarse en cachés compartidas.

#### Scenario: Vista previa completa

- GIVEN un borrador con fotos, opciones y atributos
- WHEN el dueño abre su vista previa
- THEN ve el detalle como se publicaría, identificado como vista previa

#### Scenario: Otra persona intenta verla

- GIVEN la dirección de una vista previa o de una foto de borrador
- WHEN la abre alguien que no es el dueño
- THEN no recibe el contenido ni la foto

### Requirement: Categorías, subcategorías y marcas

El dueño MUST poder crear, renombrar y eliminar categorías principales, subcategorías y marcas. Renombrar MUST NOT cambiar la dirección web. Los nombres MUST NOT repetirse, sin distinguir mayúsculas, entre las categorías principales, entre las subcategorías de una misma categoría ni entre las marcas. Solo MUST poder eliminarse lo que ningún producto usa, en cualquier estado; una categoría principal que todavía tiene subcategorías MUST NOT eliminarse.

#### Scenario: Nueva categoría principal

- GIVEN el dueño en el panel
- WHEN crea la categoría principal "Calzado"
- THEN aparece en la navegación del sitio y tiene su propia página

#### Scenario: Renombrar conserva la dirección

- GIVEN una categoría cuya dirección ya se compartió
- WHEN el dueño la renombra
- THEN esa dirección muestra la categoría con el nombre nuevo

#### Scenario: Eliminar algo en uso

- GIVEN una marca, subcategoría o categoría usada por un producto archivado
- WHEN el dueño intenta eliminarla
- THEN se rechaza e informa que está en uso

#### Scenario: Eliminar algo sin uso

- GIVEN una marca creada por error que ningún producto usa
- WHEN el dueño la elimina
- THEN deja de estar disponible en el panel

### Requirement: Protección contra ediciones desactualizadas

Guardar un producto desde una pantalla cargada antes de otro cambio de ese producto, incluido un cambio de stock por una venta o su anulación, MUST rechazarse por completo y pedir recargar.

#### Scenario: Venta durante una edición

- GIVEN el dueño tiene abierto un producto con stock 5
- WHEN se registra una venta de 1 unidad y luego guarda la pantalla anterior
- THEN el guardado se rechaza y pide recargar
- AND el stock sigue en 4

### Requirement: Panel usable en el teléfono

Todas las pantallas del panel MUST poder usarse desde 360 píxeles CSS de ancho, sin desplazamiento horizontal, con la identidad visual de MoveFit. En pantallas angostas la navegación del panel MUST estar disponible mediante un menú. Todos los controles MUST tener un nombre accesible en español y poder operarse con toques y con teclado. Los textos del panel MUST estar en español.

#### Scenario: Recorrido completo en el teléfono

- GIVEN un viewport de 360 píxeles CSS de ancho
- WHEN el dueño ingresa, crea un producto con dos opciones, atributos y fotos, lo previsualiza y lo publica
- THEN completa cada paso sin desplazamiento horizontal

#### Scenario: Recorrido en escritorio

- GIVEN una pantalla de escritorio
- WHEN el dueño hace el mismo recorrido
- THEN completa cada paso y el contenido aprovecha el ancho sin superponerse
