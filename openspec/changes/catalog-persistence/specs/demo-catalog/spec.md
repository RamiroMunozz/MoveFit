# Especificación de demo-catalog

## Purpose

Define cómo se cargan, validan, repiten y eliminan los datos demo locales para poder mostrar el proyecto antes de que exista el catálogo definitivo. Las reglas de este documento son supuestos de trabajo, no decisiones cerradas del usuario.

## Definiciones

- **Archivo demo**: el archivo local y no versionado que describe los productos demo y referencia sus fotos.
- **Datos demo**: todo lo que almacenó el comando de carga, incluidos los archivos de imagen.
- **Archivo de ejemplo**: el pequeño archivo demo ficticio versionado en el repositorio.

## Requirements

### Requirement: Carga explícita de la demo

Los datos demo MUST cargarse solo mediante un comando separado y explícito. La instalación, la preparación de la base de datos, su reinicio y las pruebas automatizadas de la aplicación MUST NOT cargarlos. El comando MUST actuar solo sobre la base de datos local y MUST rechazar cualquier otro destino.

#### Scenario: La preparación normal no tiene datos demo

- GIVEN existe un archivo demo en la máquina
- WHEN la base de datos se prepara o se reinicia con los comandos documentados
- THEN no hay datos demo

#### Scenario: Cargar un archivo válido

- GIVEN la base de datos local está en ejecución y el archivo de ejemplo es válido
- WHEN se ejecuta el comando de carga con él
- THEN termina con éxito
- AND los productos publicados del archivo se pueden recorrer

#### Scenario: Destino no local

- GIVEN una configuración que apunta a una base de datos que no está en esta máquina
- WHEN se ejecuta el comando de carga o de eliminación
- THEN termina con un estado distinto de cero y no cambia nada

#### Scenario: Base de datos detenida

- GIVEN la base de datos local está detenida
- WHEN se ejecuta el comando de carga
- THEN termina con un estado distinto de cero y un mensaje claro

### Requirement: Los datos demo quedan fuera del control de versiones

El control de versiones MUST ignorar el archivo demo y las fotos demo. El repositorio MUST contener el cargador, la definición del formato del archivo y el archivo de ejemplo. El archivo de ejemplo MUST ser ficticio y MUST NOT necesitar ningún archivo no versionado.

#### Scenario: Los archivos demo no son candidatos a confirmar

- GIVEN un archivo demo y fotos demo en sus ubicaciones documentadas
- WHEN se inspecciona el estado del control de versiones
- THEN ninguno figura como candidato a confirmar en un commit

#### Scenario: El ejemplo funciona en un clon limpio

- GIVEN un clon limpio con la base de datos local en ejecución
- WHEN se ejecuta el comando de carga con el archivo de ejemplo
- THEN tiene éxito

### Requirement: Validación del archivo completo

El comando de carga MUST validar el archivo completo, incluidas las fotos que referencia, antes de escribir nada. Un archivo que no cumpla el formato o que incumpla una regla del catálogo MUST rechazarse con un estado distinto de cero y un mensaje que identifique el problema y dónde está. Un archivo rechazado MUST dejar sin cambios los datos y archivos almacenados.

#### Scenario: Entrada no válida después de otras válidas

- GIVEN un archivo cuyos primeros productos son válidos y uno posterior tiene un precio negativo o una combinación de opciones repetida
- WHEN se ejecuta el comando de carga
- THEN nombra el producto no válido y el motivo
- AND no se almacena ni se cambia nada

#### Scenario: Foto o archivo faltante

- GIVEN un archivo demo que no existe, o que referencia una foto que no existe
- WHEN se ejecuta el comando de carga
- THEN termina con un estado distinto de cero, nombra el archivo faltante y no cambia nada

### Requirement: Carga repetible

Ejecutar de nuevo el comando de carga con el mismo archivo MUST producir el mismo catálogo, sin productos, variantes, marcas, subcategorías ni imágenes duplicados. Después de cualquier carga, los datos demo MUST coincidir con el archivo, por lo que los productos que ya no están en él se eliminan.

#### Scenario: Cargar dos veces

- GIVEN un archivo válido ya cargado
- WHEN se ejecuta de nuevo el comando de carga con el mismo archivo
- THEN tiene éxito
- AND el catálogo tiene las mismas entradas, valores y orden que después de la primera ejecución

#### Scenario: Cargar un archivo editado

- GIVEN un archivo cargado del que luego se elimina un producto
- WHEN se ejecuta de nuevo el comando de carga
- THEN ese producto ya no está en el catálogo
- AND los productos restantes coinciden con el archivo

### Requirement: La demo reemplaza los datos ficticios

Cargar datos demo MUST eliminar los productos de muestra ficticios, de modo que los visitantes nunca vean ambos juntos. La carga de datos ficticios MUST rechazarse mientras haya datos demo. Una vez eliminada la demo, el comando documentado de seed MUST restaurar el catálogo ficticio. Estos comandos MUST NOT eliminar productos de ningún otro origen.

#### Scenario: La demo se muestra sola

- GIVEN el catálogo de muestra ficticio está cargado
- WHEN se carga un archivo demo válido
- THEN el listado muestra los productos demo y ningún producto de muestra ficticio

#### Scenario: Seed sobre una demo

- GIVEN hay datos demo cargados
- WHEN se ejecuta el comando de seed ficticio
- THEN termina con un estado distinto de cero y los datos demo no cambian

#### Scenario: Volver a los datos ficticios

- GIVEN se cargaron datos demo y luego se eliminaron
- WHEN se ejecuta el comando de seed ficticio
- THEN el catálogo de muestra ficticio se puede recorrer de nuevo

### Requirement: Eliminación de la demo

Un solo comando MUST eliminar todos los datos demo, incluidos sus archivos de imagen almacenados, y MUST dejar sin cambios todos los demás datos. MUST NOT eliminar el archivo demo local ni las fotos. Ejecutarlo cuando no existen datos demo MUST tener éxito sin cambiar nada.

#### Scenario: Eliminar junto a otros datos

- GIVEN datos demo y otros datos, incluida una marca o subcategoría que ambos usan
- WHEN se ejecuta el comando de eliminación
- THEN no queda ningún producto, variante ni imagen demo
- AND los demás productos y todos los registros que usan no cambian

#### Scenario: Nada que eliminar

- GIVEN no hay datos demo cargados
- WHEN se ejecuta el comando de eliminación
- THEN tiene éxito y no cambia nada

### Requirement: Contenido de la demo

Los datos demo MUST contener solo lo que indica el catálogo de origen. Un producto sin talles ni colores indicados MUST cargarse con las opciones que tiene, y ninguna SHALL inventarse. Como el origen no indica stock, el stock MUST ser un valor provisorio explícito de demostración. Las descripciones MUST NOT hacer afirmaciones sobre salud o rendimiento. Se MAY usar marcas reales y fotos de productos. El aviso de demostración se define en `catalog-browsing`.

#### Scenario: Las opciones faltantes no se inventan

- GIVEN un producto del archivo sin opciones
- WHEN se carga y se abre
- THEN no se muestra ningún control de selección de variante

#### Scenario: El stock está marcado como provisorio

- GIVEN la definición del formato del archivo y el archivo de ejemplo
- WHEN un colaborador los revisa
- THEN las cantidades de stock están identificadas como valores provisorios de demostración

#### Scenario: Revisión manual del contenido

- GIVEN un archivo demo cargado
- WHEN se compara con su origen antes de mostrarlo
- THEN los nombres, precios y opciones coinciden con el origen
- AND ninguna descripción hace afirmaciones sobre salud o rendimiento

### Requirement: Pruebas independientes de la demo

Ninguna prueba automatizada SHALL leer el archivo demo local ni las fotos demo, ni necesitar que existan. Las pruebas automatizadas del cargador MUST usar datos ficticios.

#### Scenario: Pruebas sin archivo demo

- GIVEN un checkout sin archivo demo ni fotos
- WHEN se ejecuta cada comando de pruebas con sus requisitos previos documentados
- THEN las pruebas pasan

#### Scenario: Pruebas con un archivo demo presente

- GIVEN un checkout con un archivo demo local que no es válido
- WHEN se ejecuta cada comando de pruebas
- THEN los resultados son los mismos que sin él
