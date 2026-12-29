# Hoja de ruta y bitácora de MoveFit

Resumen vivo del proyecto: dónde está, qué sigue y por qué se decidió cada cosa.
Se lee al empezar una sesión de Claude Code, con `/iniciar-sesion`, y se actualiza
al cerrarla, con `/cerrar-sesion`.

El detalle técnico está en el [README](../README.md) y las especificaciones en
`openspec/specs/`. Este repositorio puede ser público: aquí no se anotan claves,
teléfonos, correos ni datos de clientes.

## Estado actual

Actualizado: 2026-12-29.

- **Funciona:** inicio, listado, categorías y detalle de producto con variantes.
- **Datos:** productos y precios ficticios, guardados en el código.
- **Todavía no hay:** base de datos, panel, carrito, pedidos ni sitio publicado.
- **Próximo paso:** etapa 3, base de datos local con Supabase.

## Hoja de ruta

| Etapa | Contenido | Estado |
|-------|-----------|--------|
| 1. Base del proyecto | Next.js, tests, regla de dominio aislado | Terminada |
| 2. Catálogo público | Listado, categorías, detalle y variantes | Terminada |
| 3. Base de datos | Supabase local, permisos, imágenes | Siguiente |
| 4. Panel de administración | El dueño carga productos, precios, fotos y stock | Pendiente |
| 5. Carrito y WhatsApp | El pedido se envía por WhatsApp | Pendiente |
| 6. Marca y publicación | Logo, colores, fotos reales, hosting | Pendiente |

El orden de las etapas 3 a 6 es una propuesta y puede cambiar.

## Decisiones tomadas

| Decisión | Motivo |
|----------|--------|
| Catálogo y carrito, con el pedido por WhatsApp | Modelo de venta elegido; sin pago en línea en la primera versión |
| Panel propio para administrar productos | El dueño carga sus productos sin tocar el código |
| Next.js, TypeScript, Supabase y Tailwind | Stack aprobado al inicio |
| Reglas de negocio separadas del framework | Permite cambiar la fuente de datos sin reescribirlas |
| Precios guardados en centavos enteros | Evita errores de redondeo |
| Solo dos ramas: `main` y `desarrollo` | Se trabaja en `desarrollo`; `main` recibe etapas terminadas |
| Tests de navegador de a uno | En paralelo fallaban en la máquina de desarrollo |

## Supuestos por confirmar con el dueño

- [ ] Cada variante puede tener su propio precio.
- [ ] Un producto agotado se sigue mostrando, con el texto "Sin stock".
- [ ] La cantidad exacta de stock no se muestra al público.
- [ ] Alcanza con tres categorías: suplementos, indumentaria y accesorios.
- [ ] Los precios se muestran con centavos.
- [ ] La primera versión no lleva buscador ni precios de oferta.

## Pendientes

**Del dueño**

- [ ] De 3 a 5 productos reales con variantes y precios (necesarios para la etapa 3)
- [ ] Logo y colores
- [ ] Cuenta de Instagram
- [ ] Fotos de los productos

**Del proyecto**

- [ ] Decidir si el repositorio pasa a ser privado
- [ ] Pasar las etapas terminadas a `main`
- [ ] Crear `.env.example` a mano durante la etapa 3
- [ ] Probar el sitio con un lector de pantalla
- [ ] Actualizar ESLint, porque la versión 9 ya no tiene soporte
- [ ] Ejecutar los tests automáticamente en GitHub

## Bitácora

La entrada más reciente va primero.

### 2026-12-29

- Se terminó la base del proyecto (etapa 1) y el catálogo público (etapa 2).
- Se corrigió una etiqueta engañosa: un sabor decía "Sin stock" aunque quedaba en
  otro peso. Ahora solo aparece si no queda en ninguno.
- Verificación del catálogo: 104 tests de reglas y componentes, 55 de navegador,
  lint y tipos, todo sin errores.
- La rama `desarrollo` se subió a GitHub.
- Se creó esta bitácora y los comandos `/iniciar-sesion` y `/cerrar-sesion`.
