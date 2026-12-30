# Delta de domain-isolation

## MODIFIED Requirements

### Requirement: Directorio dedicado de reglas de negocio

El proyecto MUST ofrecer un único directorio dedicado a las reglas de negocio. Ese directorio MAY contener reglas del catálogo y de ventas. Este cambio MUST NOT agregarle stubs de futuras reglas de negocio, como el carrito o el mensaje de pedido por WhatsApp.
(Antes: solo admitía reglas del catálogo.)

#### Scenario: El directorio es identificable y contiene solo reglas entregadas

- GIVEN el cambio terminado
- WHEN un colaborador consulta el README y abre el directorio de reglas de negocio
- THEN la ubicación que indica el README existe
- AND no contiene lógica de carrito ni de mensaje de pedido
- AND toda la lógica de negocio que contiene pertenece al catálogo o a las ventas
