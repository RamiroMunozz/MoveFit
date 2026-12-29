# Especificación de project-tooling

## Purpose

Define cómo un colaborador instala, ejecuta, verifica, prueba y compila la aplicación MoveFit, y qué muestra la página de inicio.

## Requirements

### Requirement: Instalación reproducible

El proyecto MUST instalarse con `npm ci` a partir de un lockfile versionado, usando solo los requisitos previos documentados en el README.

#### Scenario: Instalación desde un clon limpio

- GIVEN un clon limpio en una máquina con los requisitos previos documentados
- WHEN el colaborador ejecuta `npm ci`
- THEN la instalación termina con éxito
- AND el lockfile no se modifica

### Requirement: Comandos del proyecto

El proyecto MUST ofrecer comandos npm para desarrollo, lint, verificación de tipos, pruebas unitarias, pruebas de extremo a extremo y compilación de producción. Las pruebas unitarias MUST ejecutarse con `npm test` y las de extremo a extremo con `npm run test:e2e`. Cada comando de verificación MUST terminar con un estado distinto de cero cuando encuentra un fallo.
(Antes: el escenario del servidor de desarrollo esperaba la página de inicio provisoria.)

#### Scenario: Todas las verificaciones pasan sobre la base del proyecto

- GIVEN un proyecto instalado con los requisitos previos de prueba documentados
- WHEN el colaborador ejecuta lint, la verificación de tipos, las pruebas unitarias, las pruebas de extremo a extremo y la compilación
- THEN todos los comandos terminan con éxito

#### Scenario: El servidor de desarrollo sirve la aplicación

- GIVEN un proyecto instalado
- WHEN el colaborador ejecuta el comando de desarrollo y abre la página de inicio
- THEN se sirve la página de inicio en español

#### Scenario: Se informa un fallo

- GIVEN una prueba con una aserción que falla
- WHEN el colaborador ejecuta el comando que la corre
- THEN el comando termina con un estado distinto de cero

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

La página de inicio MUST mostrar un contenido mínimo en un español neutro y profesional, adecuado para una tienda orientada a Argentina, y el documento MUST declarar el español como idioma. La página MUST ofrecer una forma de llegar al catálogo. MUST NOT mostrar por sí misma productos ni precios, MUST NOT ofrecer carrito, pedidos ni otras funciones de negocio más allá de ese acceso, MUST NOT introducir una identidad de marca definitiva y MUST NOT mostrar el contenido predeterminado del generador del proyecto.
(Antes: una página de inicio provisoria que no ofrecía catálogo, precios ni otras funciones de negocio.)

#### Scenario: Un visitante abre la página de inicio

- GIVEN la aplicación en ejecución
- WHEN un visitante abre la página de inicio
- THEN se ve contenido en español con un enlace al catálogo
- AND el idioma del documento está declarado como español

#### Scenario: Sin contenido prematuro ni predeterminado

- GIVEN la aplicación en ejecución
- WHEN un visitante inspecciona la página de inicio y el título del documento
- THEN no hay carrito, pedidos ni identidad de marca definitiva
- AND no hay texto predeterminado en inglés del andamiaje

### Requirement: README para colaboradores

El repositorio MUST incluir un README breve que indique los requisitos previos, los pasos de preparación (incluida la instalación de cualquier navegador de pruebas), los comandos disponibles y la regla de importaciones del directorio de reglas de negocio.

#### Scenario: Seguir el README

- GIVEN un colaborador con un clon limpio y sin conocimiento previo del proyecto
- WHEN sigue únicamente el README
- THEN puede instalar, ejecutar y probar el proyecto
- AND sabe qué importaciones prohíbe el directorio de reglas de negocio

### Requirement: Higiene del repositorio

El control de versiones MUST ignorar los archivos env, las dependencias instaladas, la salida de compilación y de pruebas y el estado local de las herramientas. Ningún secreto ni estado local de herramientas SHALL quedar versionado. MUST NOT agregarse un archivo env de ejemplo salvo que la aplicación necesite una variable; si se agrega, MUST estar versionado y MUST NOT contener valores secretos.

#### Scenario: Los archivos locales quedan sin versionar

- GIVEN existen archivos env locales, dependencias, salida de compilación, salida de pruebas y estado local de herramientas
- WHEN el colaborador inspecciona el estado del control de versiones
- THEN ninguno figura como candidato a confirmar en un commit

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
