# Especificación de registro-ventas

## Purpose

Define cómo el dueño registra, consulta y anula ventas, incluidas las hechas en persona o por Instagram, y cómo afectan el stock.

## Definiciones

- **Venta**: un registro con estado, fecha y uno o más renglones.
- **Renglón**: una variante y una cantidad, con una copia del nombre del producto, los valores de opción, el precio y el costo vigentes al confirmar.
- **Estados**: confirmada y anulada.

## Requirements

### Requirement: Registrar una venta

El panel MUST ofrecer la acción "Registrar venta" para elegir una o más variantes con su cantidad, entera y mayor que cero, ver el total y confirmar. Solo MUST poder elegirse variantes activas de productos no archivados. Una venta MUST tener al menos un renglón y MUST NOT repetir una variante en dos renglones. Confirmar MUST descontar el stock de cada renglón, y ningún otro paso previo MUST modificarlo. La venta MUST NOT pedir datos del cliente ni admitir descuentos manuales.

#### Scenario: Venta confirmada

- GIVEN una variante con stock 5
- WHEN el dueño confirma una venta de 2 unidades
- THEN el stock queda en 3 y la venta figura como confirmada con su fecha

#### Scenario: Varios productos

- GIVEN dos variantes de productos distintos
- WHEN el dueño confirma una venta con ambas
- THEN se registra una sola venta y se descuenta el stock de las dos

#### Scenario: Abandonar sin confirmar

- GIVEN una venta a medio armar
- WHEN el dueño sale sin confirmar
- THEN no se registra ninguna venta y el stock no cambia

#### Scenario: Cantidad no válida o venta vacía

- GIVEN el formulario de venta
- WHEN se confirma sin renglones o con una cantidad cero, negativa o fraccionaria
- THEN se rechaza con un mensaje en español y nada cambia

### Requirement: Copia de los datos al confirmar

Cada renglón MUST guardar una copia del nombre del producto, los valores de opción, el precio unitario y el costo unitario vigentes al confirmar. Si el producto no tiene costo cargado, el renglón MUST registrar que no hay costo, no un cero. Los cambios posteriores del producto MUST NOT alterar las ventas registradas.

#### Scenario: El historial no cambia

- GIVEN una venta confirmada
- WHEN después se cambia el precio y el costo, se renombra y se archiva el producto
- THEN la venta conserva el nombre, las opciones, el precio y el costo originales

#### Scenario: Producto sin costo

- GIVEN un producto sin costo cargado
- WHEN se confirma una venta de ese producto
- THEN la venta se registra y el renglón queda sin costo

### Requirement: Stock suficiente

MUST NOT venderse más que el stock cargado. Si algún renglón no tiene stock suficiente, la venta completa MUST rechazarse, indicando cuál, sin cambiar ningún stock. El stock MUST NOT quedar negativo, ni siquiera con ventas simultáneas.

#### Scenario: Un renglón sin stock suficiente

- GIVEN una variante con stock 10 y otra con stock 1
- WHEN se confirma una venta de 2 unidades de cada una
- THEN se rechaza completa, indica la segunda y ambos stocks siguen igual

#### Scenario: Dos ventas de la última unidad

- GIVEN una variante con stock 1
- WHEN dos ventas de esa unidad se confirman al mismo tiempo
- THEN exactamente una queda confirmada y el stock queda en 0

#### Scenario: La última unidad

- GIVEN un producto cuya única variante tiene stock 1
- WHEN se confirma su venta
- THEN la siguiente visita muestra "Sin stock"

### Requirement: Envío repetido sin duplicados

Reenviar la misma confirmación MUST NOT crear otra venta ni descontar stock otra vez.

#### Scenario: Doble envío

- GIVEN una variante con stock 5
- WHEN el mismo formulario de una venta de 2 unidades se envía dos veces
- THEN existe una sola venta y el stock queda en 3

### Requirement: Historial de ventas

El panel MUST listar las ventas, de la más reciente a la más antigua, con su fecha, estado, total y renglones. Las ventas anuladas MUST seguir en el historial. Las ventas MUST NOT poder editarse ni borrarse desde el panel.

#### Scenario: Consultar el historial

- GIVEN una venta confirmada anterior y una anulada más reciente
- WHEN el dueño abre el historial
- THEN ve primero la anulada, identificada como tal, y después la confirmada

#### Scenario: Sin ventas

- GIVEN no hay ventas
- WHEN el dueño abre el historial
- THEN ve un mensaje vacío en español

### Requirement: Anulación de ventas

El dueño MUST poder anular una venta confirmada, completa y una sola vez, con una confirmación explícita. Anular MUST devolver al stock las cantidades de cada renglón y marcar la venta como anulada. Si la variante de un renglón ya no existe, la anulación MUST completarse sin devolver stock para ese renglón e informarlo.

#### Scenario: Anular

- GIVEN una venta confirmada de 2 unidades sobre una variante que quedó en 3
- WHEN el dueño la anula
- THEN el stock queda en 5 y la venta figura como anulada

#### Scenario: Repetir la anulación

- GIVEN una venta anulada
- WHEN se intenta anularla de nuevo, incluso con un reenvío
- THEN el stock no cambia

#### Scenario: Variante desactivada o producto archivado

- GIVEN una venta de una variante que después se desactivó
- WHEN el dueño anula la venta
- THEN el stock vuelve a la variante, que sigue desactivada

#### Scenario: La variante ya no existe

- GIVEN una venta de un producto que se eliminó al quitar la demo
- WHEN el dueño anula la venta
- THEN la venta queda anulada y se informa que no se devolvió stock

### Requirement: Modelo preparado para pedidos pendientes

El registro de ventas MUST permitir que un cambio posterior agregue pedidos pendientes que no descuentan stock y se confirman con las mismas reglas. Este cambio MUST NOT ofrecer pedidos pendientes, carrito ni envío de pedidos.

#### Scenario: Solo dos estados

- GIVEN el cambio terminado
- WHEN el dueño recorre el panel y el historial
- THEN solo encuentra ventas confirmadas y anuladas
