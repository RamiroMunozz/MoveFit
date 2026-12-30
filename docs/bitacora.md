# Hoja de ruta y bitácora de MoveFit

Resumen vivo del proyecto: dónde está, qué sigue y por qué se decidió cada cosa.
Se lee al empezar una sesión de Claude Code, con `/iniciar-sesion`, y se actualiza
al cerrarla, con `/cerrar-sesion`.

El detalle técnico está en el [README](../README.md) y las especificaciones en
`openspec/specs/`. Este repositorio puede ser público: aquí no se anotan claves,
teléfonos, correos ni datos de clientes.

## Estado actual

Actualizado: 2026-12-29.

- **Funciona:** inicio, listado, categorías, subcategorías y detalle de producto con
  variantes y marca, leídos en cada visita de una base de datos local.
- **Datos:** productos, marcas y precios ficticios.
- **Protección:** los tests y el reinicio de la base se niegan si hay datos cargados
  a mano.
- **Todavía no hay:** fotos, catálogo de demostración, identidad visual, panel,
  carrito, pedidos ni sitio publicado.
- **Para verlo:** abrir Docker, `npm run db:start` y `npm run dev`.
- **Próximo paso:** porción 5a de `catalog-persistence` (tarea 6.1), almacenamiento
  privado de las fotos. Empieza con una verificación que puede detener la porción.

## Hoja de ruta

| Etapa | Contenido | Estado |
|-------|-----------|--------|
| 1. Base del proyecto | Next.js, tests, regla de dominio aislado | Terminada |
| 2. Catálogo público | Listado, categorías, detalle y variantes | Terminada |
| 3. Base de datos | Supabase local, permisos, marca, fotos y subcategorías | En curso |
| 4. Marca | Logo, colores y diseño | Pendiente |
| 5. Panel de administración | El dueño carga productos, precios, fotos y stock | Pendiente |
| 6. Carrito y WhatsApp | El pedido se envía por WhatsApp | Pendiente |
| 7. Cierre y publicación | Revisión final, hosting y carga del catálogo por el dueño | Pendiente |

El orden de las etapas 3 a 7 es una propuesta y puede cambiar. Lo único fijo es que
la publicación va al final.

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
| Sumar marca, fotos y subcategorías en la etapa 3 | El catálogo real las necesita y agregarlas después cuesta más |
| El dueño carga todo su catálogo desde el panel | Conoce talles, colores y stock; el repositorio solo lleva datos ficticios |
| La marca se hace antes que el panel | Las capturas para el dueño ya muestran su identidad y el panel nace con ese diseño |
| No publicar el sitio hasta que esté terminado | Se arma en local; al dueño se le muestran capturas o videos |
| Catálogo de demostración, cargado solo en la máquina de desarrollo | Permite mostrarle el proyecto al dueño; se borra antes de la carga definitiva |
| Escribir el proyecto en español | Pedido del usuario; los nombres internos ya existentes quedan en inglés y los nuevos van en español |
| Un solo nivel de subcategorías (Mujer y Hombre) | Con pocas prendas, dividir más dejaría páginas casi vacías |
| La página de error puede verse en blanco sin JavaScript | El estado HTTP es correcto y evitarlo exige rediseñar el manejo de errores |
| Aceptar commits de más de 400 líneas si cada uno es una función completa | La estimación inicial quedó muy corta, sobre todo por las pruebas |
| Los commits los hace el usuario | Preferencia del usuario |
| Dejar los combos para más adelante | Mezclan stock de varios productos y necesitan su propio diseño |
| El panel permite elegir, editar y agregar cualquier característica del producto (nombre, precio, stock, marca, categoría y subcategoría, opciones y sus valores, descripción y fotos) | Las dudas del catálogo las resuelve el dueño sin tocar el código |
| Solo fondo claro | Elección del dueño sobre las maquetas |
| Animaciones: tarjetas en 3D, producto que vuela al pedido y combo que se arma al scrollear | Elegidas sobre la vitrina; las dos últimas llegan con el carrito y los combos |
| Stock por cantidad; baja cuando el dueño confirma la venta | El pedido se cierra por WhatsApp: descontar al enviarlo restaría ventas no concretadas |
| El dueño edita desde el panel todo lo visible (portada, carrusel, destacados, ofertas, combos, animaciones y sus textos) y ve estadísticas | Que la maneje sin depender del desarrollador |
| Hasta dos opciones con stock, un precio por producto y ventas al precio publicado | Aprobado por el usuario |
| Cada producto lleva costo, privado, y cada venta guarda el costo del momento | El dueño quiere ver ganancias |
| Si un producto se agota se muestra "Sin stock" | Confirmado por el dueño |
| El precio no cambia por talle ni por sabor | Confirmado por el dueño |
| La primera versión incluye buscador, precios de oferta y combos | Pedido del dueño; reemplaza la decisión de dejar los combos para más adelante |
| Un combo agrupa productos existentes, con precio propio | Los ejemplos del dueño son sumas de productos del catálogo con descuento |
| Pedido por WhatsApp con datos completos; efectivo o transferencia al mismo precio; sin compra mínima | Confirmado por el dueño |
| Envíos gratis; a San Rafael y a todo el país | Confirmado por el dueño, falta aclarar si fuera de San Rafael también es gratis |
| Los cambios de talle se coordinan por WhatsApp | Forma de trabajo actual del dueño |
| Solo el dueño administra, desde celular o computadora | Confirmado por el dueño |

## Supuestos por confirmar con el dueño

- [ ] Cada variante puede tener su propio precio.
- [ ] Un producto agotado se sigue mostrando, con el texto "Sin stock".
- [ ] La cantidad exacta de stock no se muestra al público.
- [ ] Tres categorías principales (suplementos, indumentaria y accesorios), con
  subcategorías.
- [ ] Los precios se muestran sin centavos: en el catálogo real son todos enteros.
- [ ] La primera versión no lleva buscador ni precios de oferta.

## Pendientes

**Del dueño**

- [x] Productos reales con precios: están en su catálogo en PDF
- [x] Cuenta de Instagram
- [x] Logo en JPEG; colores medidos: rojo `#E31E25` y gris `#4F4F4D`
- [ ] Logo original en vector (SVG, AI, CDR o PDF) y versión para fondo oscuro
- [ ] Cargar productos, talles, colores, precios, stock y fotos cuando el panel esté
  publicado

**Del proyecto**

- [ ] Decidir si el repositorio pasa a ser privado
- [ ] Pasar las etapas terminadas a `main`
- [x] Crear `.env.example` a mano durante la etapa 3
- [ ] Comprobar `npm ci` y la compilación con Docker detenido
- [ ] Corregir el título vacío de la pestaña cuando falla una categoría o un producto
- [ ] Traducir los documentos de los cambios archivados
- [ ] Probar el sitio con un lector de pantalla
- [ ] Actualizar ESLint, porque la versión 9 ya no tiene soporte
- [ ] Ejecutar los tests automáticamente en GitHub

## Referencias

- [Instagram de MoveFit](https://www.instagram.com/movefit_sr/): identidad en negro,
  rojo y blanco.
- [Catálogo en PDF](https://drive.google.com/file/d/1uxFqI58bcwda_ogoL6Sx8LuiPHbC7SbX/view):
  unos 58 productos reales, enlazado desde el Instagram.
- [Suplement House](https://suplementhouse.vercel.app/): sitio que el dueño dio como
  referencia. Se toma la estructura, no los textos, el logo ni las fotos.

## Bitácora

La entrada más reciente va primero.

### 2026-12-29

- `catalog-persistence`: se terminaron las porciones 1 a 4 (base de datos y permisos,
  conexión y carga, sitio leyendo de la base, marcas y subcategorías). Quedan las
  fotos y el catálogo de demostración.
- Se tradujeron al español el código, las pruebas, los mensajes y los documentos
  vigentes.
- Última verificación: 199 tests de reglas y componentes, 202 de base de datos, 81
  de navegador, lint y tipos, todo sin errores.
- Se quitaron marcas reales de un documento de exploración. Siguen en el historial
  de git.
- Se revisaron las referencias del dueño y se encontró su catálogo real. Con eso se
  amplió el alcance de la etapa 3 y se abrió `catalog-persistence`.
- Se decidió que el dueño cargue todo su catálogo desde el panel.
- Se terminó la base del proyecto (etapa 1) y el catálogo público (etapa 2).
- Se corrigió una etiqueta engañosa: un sabor decía "Sin stock" aunque quedaba en
  otro peso. Ahora solo aparece si no queda en ninguno.
- Verificación del catálogo: 104 tests de reglas y componentes, 55 de navegador,
  lint y tipos, todo sin errores.
- La rama `desarrollo` se subió a GitHub.
- Se creó esta bitácora y los comandos `/iniciar-sesion` y `/cerrar-sesion`.
