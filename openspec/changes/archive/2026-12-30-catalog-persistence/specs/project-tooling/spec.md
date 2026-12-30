# Delta de project-tooling

## MODIFIED Requirements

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
