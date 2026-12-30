# Delta de demo-catalog

## ADDED Requirements

### Requirement: Los comandos de datos conservan el historial de ventas

Cargar, recargar o eliminar la demo, y cargar los datos de muestra, MUST NOT borrar ni alterar ventas ya registradas, y MUST NOT fallar porque existan ventas de los productos que reemplazan o eliminan.

#### Scenario: Quitar la demo con ventas

- GIVEN una venta confirmada de un producto demo
- WHEN se ejecuta el comando de eliminación de la demo
- THEN tiene éxito y no queda el producto demo
- AND la venta conserva su fecha, estado, nombre, opciones, cantidad, precio y costo

#### Scenario: Cargar la demo con ventas de muestra

- GIVEN una venta confirmada de un producto de muestra
- WHEN se carga la demo
- THEN la carga tiene éxito y la venta no cambia

#### Scenario: Recargar la demo

- GIVEN una venta confirmada de un producto demo
- WHEN se carga de nuevo el mismo archivo
- THEN la carga tiene éxito y la venta no cambia
