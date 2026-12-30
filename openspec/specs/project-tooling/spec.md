# Especificación de project-tooling

## Purpose

Define cómo un colaborador instala, ejecuta, verifica, prueba y compila la aplicación MoveFit, y qué muestra la página de inicio.

## Requirements

### Requirement: Instalación reproducible

El proyecto MUST instalarse con `npm ci` a partir de un lockfile versionado, usando solo los requisitos previos documentados en el README. Docker es un requisito previo documentado para la base de datos local, pero la instalación MUST NOT requerir que esté en ejecución.
(Antes: no existía el requisito previo de Docker.)

#### Scenario: Instalación desde un clon limpio

- GIVEN un clon limpio en una máquina con los requisitos previos documentados
- WHEN el colaborador ejecuta `npm ci`
- THEN la instalación termina con éxito
- AND el lockfile no se modifica

#### Scenario: Instalar con Docker detenido

- GIVEN un clon limpio y Docker sin ejecutarse
- WHEN el colaborador ejecuta `npm ci`
- THEN la instalación termina con éxito

### Requirement: Comandos del proyecto

El proyecto MUST ofrecer comandos npm para desarrollo, lint, verificación de tipos, pruebas unitarias, pruebas de base de datos, pruebas de extremo a extremo, compilación de producción, inicio, reinicio y detención de la base de datos local, y carga y eliminación de la demo. Las pruebas unitarias MUST ejecutarse con `npm test` y las de extremo a extremo con `npm run test:e2e`. Lint, la verificación de tipos, `npm test` y la compilación MUST funcionar con Docker detenido y sin valores env. Las pruebas de base de datos y las de extremo a extremo MUST requerir la base de datos local y MUST fallar con un mensaje claro, sin omitirse nunca, cuando no está en ejecución. Cada comando de verificación MUST terminar con un estado distinto de cero cuando encuentra un fallo.
(Antes: no había comandos de base de datos, de pruebas de base de datos ni de demo, y ninguna verificación dependía de una base de datos local.)

#### Scenario: Todas las verificaciones pasan sobre la base del proyecto

- GIVEN un proyecto instalado con los requisitos previos de prueba documentados y la base de datos local en ejecución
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

- GIVEN la base de datos local no está en ejecución
- WHEN el colaborador ejecuta el comando de pruebas de base de datos
- THEN termina con un estado distinto de cero e indica que la base de datos no está disponible
- AND ninguna prueba se informa como omitida ni como aprobada por ese motivo

### Requirement: Pruebas iniciales significativas

El comando de pruebas unitarias y el de pruebas de extremo a extremo MUST ejecutar cada uno al menos una prueba que verifique comportamiento entregado por la aplicación. Esas pruebas MUST NOT depender de lógica de negocio que la aplicación no entrega.
(Antes: las pruebas verificaban el comportamiento del cambio de base, incluido el contenido provisorio de la página de inicio, y no podían depender de lógica de negocio inventada.)

#### Scenario: Las pruebas unitarias verifican comportamiento real

- GIVEN un proyecto instalado
- WHEN el colaborador ejecuta `npm test`
- THEN se ejecuta y pasa al menos una prueba
- AND esa prueba verifica comportamiento entregado por la aplicación

#### Scenario: La prueba de extremo a extremo verifica la página de inicio

- GIVEN un proyecto instalado con el navegador de pruebas requerido
- WHEN el colaborador ejecuta `npm run test:e2e`
- THEN al menos una prueba carga la página de inicio y verifica su contenido en español y su acceso al catálogo
### Requirement: Página de inicio en español con acceso al catálogo

La página de inicio MUST usar un español claro y profesional, adecuado para una tienda orientada a Argentina, y el documento MUST declarar el español como idioma. MUST usar la identidad de MoveFit (logo, colores y tipografía) sobre fondo claro. MUST ofrecer enlaces al listado y a las tres categorías. Las fotos, los productos y los precios que muestre MUST salir del catálogo, y la página MUST seguir sirviéndose cuando el catálogo está vacío o sin imágenes. MUST mostrar el mismo aviso de muestra o de demostración que el catálogo. MUST NOT ofrecer carrito, pedidos, buscador, ofertas ni combos, y MUST NOT mostrar el contenido predeterminado del generador del proyecto. El movimiento decorativo MUST desaparecer cuando el visitante pide reducir el movimiento, sin ocultar contenido, y el carrusel de productos MUST NOT avanzar solo.
(Antes: contenido mínimo, sin productos, precios ni identidad de marca.)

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

### Requirement: README para colaboradores

El repositorio MUST incluir un README breve que indique los requisitos previos (incluido Docker), los pasos de preparación (incluidos la base de datos local, las variables env que necesita y la instalación de cualquier navegador de pruebas), los comandos disponibles (incluidos los de base de datos, pruebas de base de datos y demo), qué verificaciones necesitan la base de datos local y la regla de importaciones del directorio de reglas de negocio. MUST indicar que reiniciar la base de datos y ejecutar pruebas puede eliminar los datos demo cargados, si es así.
(Antes: no había información sobre la base de datos ni la demo.)

#### Scenario: Seguir el README

- GIVEN un colaborador con un clon limpio y sin conocimiento previo del proyecto
- WHEN sigue únicamente el README
- THEN puede instalar, ejecutar y probar el proyecto
- AND sabe qué importaciones prohíbe el directorio de reglas de negocio

#### Scenario: Instrucciones de la demo

- GIVEN un colaborador con la base de datos local en ejecución
- WHEN sigue únicamente el README
- THEN puede cargar el archivo demo de ejemplo y eliminarlo

### Requirement: Higiene del repositorio

El control de versiones MUST ignorar los archivos env, las dependencias instaladas, la salida de compilación y de pruebas, el estado local de las herramientas, el estado local de la base de datos y el archivo y las fotos demo locales. Ningún secreto, dato de cliente, estado local de herramientas ni foto demo SHALL quedar versionado. MUST NOT agregarse un archivo env de ejemplo salvo que la aplicación necesite una variable; si se agrega, MUST estar versionado y MUST NOT contener valores secretos.
(Antes: no había estado local de base de datos ni archivos demo que ignorar.)

#### Scenario: Los archivos locales quedan sin versionar

- GIVEN existen archivos env locales, dependencias, salida de compilación, salida de pruebas y estado local de herramientas
- WHEN el colaborador inspecciona el estado del control de versiones
- THEN ninguno figura como candidato a confirmar en un commit

#### Scenario: El estado de la base de datos y los archivos demo quedan sin versionar

- GIVEN se inició una base de datos local y existen un archivo demo y fotos
- WHEN el colaborador inspecciona el estado del control de versiones
- THEN ni el estado de la base de datos ni los archivos demo figuran como candidatos a confirmar en un commit
### Requirement: Preservación de los archivos existentes del proyecto

La creación del andamiaje MUST NOT eliminar ni sobrescribir el contenido preexistente de `openspec/`, `.atl/` o `.claude/`, salvo la actualización prevista de `openspec/config.yaml`.

#### Scenario: Andamiaje sobre una carpeta que no está vacía

- GIVEN la carpeta ya contiene archivos de planificación y de herramientas
- WHEN se agrega el andamiaje
- THEN esos archivos siguen presentes
- AND salvo la actualización de configuración prevista, su contenido no cambia

### Requirement: Configuración de pruebas SDD precisa

`openspec/config.yaml` MUST registrar los comandos reales de pruebas, compilación y calidad y la disponibilidad de las herramientas, y MUST NOT informar el ejecutor de pruebas como pendiente. Las capacidades que este cambio no entrega SHALL seguir informándose como no disponibles.

#### Scenario: La configuración coincide con el proyecto

- GIVEN el andamiaje está completo
- WHEN un colaborador ejecuta cada comando registrado en `openspec/config.yaml`
- THEN cada comando existe y termina con éxito
- AND ninguna capacidad entregada figura como pendiente o no disponible

### Requirement: Neutralidad respecto del hosting

El proyecto MUST NOT incluir dependencias, configuración ni API específicas de un proveedor de hosting.

#### Scenario: Compilar sin una cuenta de hosting

- GIVEN una máquina sin cuenta de hosting, sin herramientas del proveedor ni secretos
- WHEN el colaborador compila el proyecto
- THEN la compilación termina con éxito
