# Especificación de acceso-panel

## Purpose

Define quién puede entrar al panel de administración, cómo ingresa y sale, cómo se crea o recupera la única cuenta del dueño y cómo se rechaza a cualquier otra persona.

## Definiciones

- **Panel**: las páginas y operaciones de administración, bajo la dirección `/panel`.
- **Dueño**: la única cuenta registrada como administradora. Estar autenticado no convierte a una cuenta en dueña.

## Requirements

### Requirement: Ingreso y salida del dueño

El dueño MUST poder ingresar con correo y contraseña, desde el teléfono o la computadora, y MUST poder cerrar la sesión. La sesión MUST mantenerse al navegar y recargar hasta que la cierre o venza. Un ingreso fallido MUST mostrar un mensaje en español que no revele si el correo existe.

#### Scenario: Ingreso correcto

- GIVEN la cuenta del dueño creada
- WHEN ingresa su correo y contraseña correctos
- THEN accede al panel
- AND puede recargar la página sin volver a ingresar

#### Scenario: Credenciales incorrectas

- GIVEN la cuenta del dueño creada
- WHEN se intenta ingresar con una contraseña incorrecta o con un correo inexistente
- THEN no se accede al panel
- AND ambos casos muestran el mismo mensaje

#### Scenario: Salida

- GIVEN el dueño con sesión iniciada
- WHEN cierra la sesión y vuelve a abrir una dirección del panel
- THEN se le pide ingresar y no se muestra ningún dato del panel

### Requirement: Acceso exclusivo del dueño

Toda página y toda operación del panel MUST verificar en el servidor que quien la solicita es el dueño. Un visitante sin sesión MUST ser llevado al ingreso. Una cuenta autenticada que no es la del dueño MUST ser rechazada sin recibir datos. La protección MUST NOT depender solo de ocultar enlaces o controles. Las páginas del panel MUST NOT guardarse en cachés compartidas.

#### Scenario: Visitante sin sesión

- GIVEN un visitante sin sesión
- WHEN abre directamente una dirección del panel
- THEN se le muestra el ingreso y no recibe datos del panel

#### Scenario: Cuenta que no es la del dueño

- GIVEN una cuenta autenticada que no está registrada como dueña
- WHEN abre el panel o invoca directamente una de sus operaciones
- THEN se rechaza y no cambia ningún dato

#### Scenario: Se retira el permiso de administración

- GIVEN el dueño con sesión iniciada
- WHEN su cuenta deja de estar registrada como administradora y luego intenta guardar un cambio
- THEN el cambio se rechaza
- AND el sitio público sigue funcionando

### Requirement: Cuenta única sin registro público

El sistema MUST NOT permitir que alguien cree una cuenta por sí mismo, ni desde la aplicación ni llamando directamente al servicio de autenticación. MUST existir como máximo una cuenta de dueño. La aplicación MUST NOT ofrecer una pantalla para recuperar la contraseña. La contraseña MUST cumplir un largo mínimo documentado, mayor que 6 caracteres.

#### Scenario: Intento de registro

- GIVEN la aplicación y la base de datos en ejecución
- WHEN alguien intenta registrar una cuenta nueva con la credencial pública
- THEN el intento se rechaza

#### Scenario: Contraseña demasiado corta

- GIVEN una contraseña más corta que el mínimo documentado
- WHEN se intenta usarla para crear o recuperar la cuenta
- THEN se rechaza con un mensaje que indica el mínimo

### Requirement: Alta y recuperación de la cuenta del dueño

El proyecto MUST ofrecer un comando local que cree la cuenta del dueño o, si ya existe, restablezca su contraseña. El comando MUST actuar solo sobre una base de datos de este equipo, MUST NOT dejar contraseñas en archivos versionados y MUST NOT duplicar la cuenta al repetirse. El README MUST documentar cómo se crea y recupera la cuenta, tanto en local como en el proyecto publicado.

#### Scenario: Alta en una base nueva

- GIVEN una base de datos local sin cuenta de dueño
- WHEN se ejecuta el comando con un correo y una contraseña válidos
- THEN el dueño puede ingresar al panel

#### Scenario: Recuperación

- GIVEN la cuenta del dueño ya existe
- WHEN se ejecuta de nuevo el comando con su correo y otra contraseña
- THEN la contraseña nueva funciona y la anterior no
- AND sigue existiendo una sola cuenta de dueño

#### Scenario: Destino no local

- GIVEN una configuración que apunta a una base de datos que no está en este equipo
- WHEN se ejecuta el comando
- THEN termina con un estado distinto de cero y no cambia nada
