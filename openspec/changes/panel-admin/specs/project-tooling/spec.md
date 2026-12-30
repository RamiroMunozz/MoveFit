# Delta de project-tooling

## ADDED Requirements

### Requirement: Entorno de pruebas aislado

Las pruebas de base de datos y las de extremo a extremo MUST usar solo un entorno de pruebas local y descartable, con datos separados de la base de desarrollo y el mismo esquema. Antes de escribir, MUST comprobar que el destino es ese entorno y MUST NOT recurrir a la base de desarrollo. MUST rechazar destinos que no sean de este equipo. Ambos entornos SHOULD poder ejecutarse a la vez; si el equipo no lo soporta, MAY alternarse, sin perder la separación de datos.

#### Scenario: Las pruebas no tocan los datos de desarrollo

- GIVEN la base de desarrollo con productos del dueño, ventas, cuenta del dueño y datos demo
- WHEN se ejecutan las pruebas de base de datos y las de extremo a extremo
- THEN pasan y los datos de desarrollo no cambian

#### Scenario: Entorno de pruebas detenido

- GIVEN la base de desarrollo en ejecución y el entorno de pruebas detenido
- WHEN se ejecuta cualquiera de esas pruebas
- THEN terminan con un estado distinto de cero e indican que falta el entorno de pruebas
- AND la base de desarrollo no se modifica

#### Scenario: Destino equivocado

- GIVEN una configuración de pruebas que apunta a la base de desarrollo o a otro equipo
- WHEN se ejecutan las pruebas
- THEN terminan con un estado distinto de cero sin escribir nada

### Requirement: Reinicio protegido de la base de desarrollo

El comando de reinicio MUST negarse cuando la base de desarrollo tiene datos ingresados por el dueño, incluidas ventas de cualquier producto. Solo una indicación explícita y documentada MAY omitir esa protección.

#### Scenario: Reinicio con ventas

- GIVEN la base de desarrollo tiene al menos una venta y ningún producto del dueño
- WHEN se ejecuta el comando de reinicio
- THEN se niega, informa el motivo y no borra nada

#### Scenario: Reinicio sin datos propios

- GIVEN la base de desarrollo tiene solo datos de muestra o demo y ninguna venta
- WHEN se ejecuta el comando de reinicio
- THEN reinicia la base

## MODIFIED Requirements

### Requirement: Comandos del proyecto

El proyecto MUST ofrecer comandos npm para desarrollo, lint, verificación de tipos, pruebas unitarias, pruebas de base de datos, pruebas de extremo a extremo, compilación de producción, inicio, reinicio y detención de la base de datos local, inicio y detención del entorno de pruebas, creación o recuperación de la cuenta del dueño, y carga y eliminación de la demo. Las pruebas unitarias MUST ejecutarse con `npm test` y las de extremo a extremo con `npm run test:e2e`. Lint, la verificación de tipos, `npm test` y la compilación MUST funcionar con Docker detenido y sin valores env. Las pruebas de base de datos y las de extremo a extremo MUST requerir el entorno de pruebas y MUST fallar con un mensaje claro, sin omitirse nunca, cuando no está en ejecución. Cada comando de verificación MUST terminar con un estado distinto de cero cuando encuentra un fallo.
(Antes: las pruebas usaban la base de datos local de desarrollo y no había comandos de entorno de pruebas ni de cuenta.)

#### Scenario: Todas las verificaciones pasan sobre la base del proyecto

- GIVEN un proyecto instalado con los requisitos previos de prueba documentados y el entorno de pruebas en ejecución
- WHEN el colaborador ejecuta lint, la verificación de tipos, las pruebas unitarias, las pruebas de base de datos, las pruebas de extremo a extremo y la compilación
- THEN todos los comandos terminan con éxito

#### Scenario: El servidor de desarrollo sirve la aplicación

- GIVEN un proyecto instalado
- WHEN el colaborador ejecuta el comando de desarrollo y abre la página de inicio
- THEN se sirve la página de inicio en español

#### Scenario: Se informa un fallo

- GIVEN una prueba con una aserción que falla
- WHEN el colaborador ejecuta el comando que la corre
- THEN el comando termina con un estado distinto de cero

#### Scenario: Verificaciones sin Docker

- GIVEN Docker está detenido y no existen valores env
- WHEN el colaborador ejecuta lint, la verificación de tipos, `npm test` y la compilación
- THEN todos los comandos terminan con éxito

#### Scenario: Pruebas de base de datos sin base de datos

- GIVEN el entorno de pruebas no está en ejecución
- WHEN el colaborador ejecuta el comando de pruebas de base de datos
- THEN termina con un estado distinto de cero e indica que el entorno de pruebas no está disponible
- AND ninguna prueba se informa como omitida ni como aprobada por ese motivo

### Requirement: Página de inicio en español con acceso al catálogo

La página de inicio MUST usar un español claro y profesional, adecuado para una tienda orientada a Argentina, y el documento MUST declarar el español como idioma. MUST usar la identidad de MoveFit (logo, colores y tipografía) sobre fondo claro. MUST ofrecer enlaces al listado y a todas las categorías principales almacenadas. Las fotos, los productos y los precios que muestre MUST salir del catálogo, y la página MUST seguir sirviéndose cuando el catálogo está vacío o sin imágenes, o con categorías distintas de las de muestra. MUST mostrar el mismo aviso de muestra o de demostración que el catálogo, cuando corresponde. MUST NOT ofrecer carrito, pedidos, buscador, ofertas ni combos, y MUST NOT mostrar el contenido predeterminado del generador del proyecto. El movimiento decorativo MUST desaparecer cuando el visitante pide reducir el movimiento, sin ocultar contenido, y el carrusel de productos MUST NOT avanzar solo.
(Antes: enlazaba a tres categorías fijas y siempre mostraba un aviso.)

#### Scenario: Un visitante abre la página de inicio

- GIVEN la aplicación en ejecución
- WHEN un visitante abre la página de inicio
- THEN se ve contenido en español con la marca y un enlace al catálogo
- AND el idioma del documento está declarado como español

#### Scenario: Sin funciones prematuras ni contenido predeterminado

- GIVEN la aplicación en ejecución
- WHEN un visitante inspecciona la página de inicio y el título del documento
- THEN no hay carrito ni pedidos
- AND no hay texto predeterminado en inglés del andamiaje

#### Scenario: Reducir movimiento

- GIVEN un visitante que pide reducir el movimiento
- WHEN abre la página de inicio y baja
- THEN nada se anima ni se desplaza solo y todo el contenido se ve

#### Scenario: Categoría principal nueva en el inicio

- GIVEN una cuarta categoría principal almacenada
- WHEN un visitante abre la página de inicio
- THEN encuentra su enlace y la página se ve correctamente

### Requirement: README para colaboradores

El repositorio MUST incluir un README breve que indique los requisitos previos (incluido Docker), los pasos de preparación (incluidos la base de datos local, el entorno de pruebas, la cuenta del dueño, las variables env que necesita y la instalación de cualquier navegador de pruebas), los comandos disponibles (incluidos los de base de datos, pruebas, cuenta del dueño y demo), el uso del panel, qué verificaciones necesitan el entorno de pruebas y la regla de importaciones del directorio de reglas de negocio. MUST indicar qué datos elimina reiniciar la base de desarrollo, incluida la cuenta local del dueño, y que las pruebas no la modifican.
(Antes: no describía el panel, la cuenta ni un entorno de pruebas separado.)

#### Scenario: Seguir el README

- GIVEN un colaborador con un clon limpio y sin conocimiento previo del proyecto
- WHEN sigue únicamente el README
- THEN puede instalar, ejecutar y probar el proyecto, y crear la cuenta para entrar al panel
- AND sabe qué importaciones prohíbe el directorio de reglas de negocio

#### Scenario: Instrucciones de la demo

- GIVEN un colaborador con la base de datos local en ejecución
- WHEN sigue únicamente el README
- THEN puede cargar el archivo demo de ejemplo y eliminarlo
