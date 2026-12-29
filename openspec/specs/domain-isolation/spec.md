# Especificación de domain-isolation

## Purpose

Mantiene las reglas de negocio (el futuro carrito, los precios y el mensaje de pedido por WhatsApp) independientes del framework de la aplicación y de la infraestructura.

## Requirements

### Requirement: Directorio dedicado de reglas de negocio

El proyecto MUST ofrecer un único directorio dedicado a las reglas de negocio. Ese directorio MAY contener reglas del catálogo. Este cambio MUST NOT agregarle lógica de negocio ni stubs de futuras reglas de negocio, como el carrito o el mensaje de pedido por WhatsApp.
(Antes: el directorio no debía contener ninguna lógica de negocio, incluida la de precios.)

#### Scenario: El directorio es identificable y contiene solo reglas entregadas

- GIVEN el cambio terminado
- WHEN un colaborador consulta el README y abre el directorio de reglas de negocio
- THEN la ubicación que indica el README existe
- AND no contiene lógica de carrito ni de mensaje de pedido
- AND toda la lógica de negocio que contiene pertenece al catálogo
### Requirement: Reglas de negocio independientes del framework

Los módulos del directorio de reglas de negocio, incluidos sus subdirectorios, MUST NOT importar código del framework de la aplicación, de bibliotecas de interfaz ni de infraestructura (almacén de datos, autenticación, almacenamiento de archivos). La restricción MUST NOT aplicarse al código fuera de ese directorio.

#### Scenario: Módulo que cumple

- GIVEN un módulo del directorio de reglas de negocio que no importa código de framework ni de infraestructura
- WHEN se ejecuta la verificación automatizada del límite
- THEN no se informa ninguna violación del límite

#### Scenario: Framework usado fuera del directorio

- GIVEN un módulo fuera del directorio de reglas de negocio que importa código del framework
- WHEN se ejecuta la verificación automatizada del límite
- THEN no se informa ninguna violación del límite para ese módulo

### Requirement: Verificación automatizada del límite

Una importación prohibida desde el directorio de reglas de negocio MUST hacer fallar una verificación automatizada que se ejecuta mediante un comando documentado del proyecto. El fallo MUST identificar el archivo y la importación infractores.

#### Scenario: Se rechaza una importación del framework

- GIVEN un módulo del directorio de reglas de negocio que importa el framework de la aplicación o una biblioteca de interfaz
- WHEN se ejecuta la verificación automatizada del límite
- THEN el comando termina con un estado distinto de cero
- AND la salida identifica el archivo y la importación prohibida

#### Scenario: Se rechaza una importación de infraestructura

- GIVEN un módulo del directorio de reglas de negocio que importa un cliente de infraestructura
- WHEN se ejecuta la verificación automatizada del límite
- THEN el comando termina con un estado distinto de cero
- AND la salida identifica el archivo y la importación prohibida

#### Scenario: Violación en un directorio anidado

- GIVEN un módulo en un subdirectorio del directorio de reglas de negocio con una importación prohibida
- WHEN se ejecuta la verificación automatizada del límite
- THEN el comando termina con un estado distinto de cero
