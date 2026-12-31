# Hoja de ruta y bitácora de MoveFit

Resumen vivo del proyecto: dónde está, qué sigue y por qué se decidió cada cosa.
Se lee al empezar una sesión de Claude Code, con `/iniciar-sesion`, y se actualiza
al cerrarla, con `/cerrar-sesion`.

El detalle técnico está en el [README](../README.md) y las especificaciones en
`openspec/specs/`. Este repositorio puede ser público: aquí no se anotan claves,
teléfonos, correos ni datos de clientes.

## Estado actual

Actualizado: 2026-12-31.

- **Funciona:** el sitio público con la identidad de MoveFit, menú de teléfono, fotos
  y subcategorías; y el panel (en `/panel`) con ingreso, salida y gestión de productos.
- **Panel:** permite listar, buscar por nombre, crear, editar, publicar, archivar y
  restaurar productos. Todavía no carga talles ni colores, atributos, fotos,
  categorías, marcas ni ventas.
- **Datos:** catálogo de demostración cargado solo en la máquina de desarrollo.
- **Pruebas:** usan una base local aparte; se enciende con
  `npm run pruebas:iniciar`.
- **Todavía no hay:** ventas, contenido editable, ofertas, combos, estadísticas,
  buscador en la tienda, pedido por WhatsApp ni sitio publicado.
- **Para verlo:** abrir Docker, `npm run db:start` y `npm run dev`.
- **Próximo paso:** porción U4a de `panel-admin` (tareas 4.1 a 4.3), guardado de
  talles, colores y stock. Antes, decidir si "Archivar" pide confirmación.

## Hoja de ruta

| Etapa | Contenido | Estado |
|-------|-----------|--------|
| 1. Base del proyecto | Next.js, tests, regla de dominio aislado | Terminada |
| 2. Catálogo público | Listado, categorías, detalle y variantes | Terminada |
| 3. Base de datos | Supabase local, permisos, marca, fotos y subcategorías | Terminada |
| 4. Marca | Logo, colores y diseño | Terminada; falta probar en un teléfono real |
| 5. Panel de administración | Productos, fotos, stock y ventas (`panel-admin`) | En curso |
| 6. Etapas siguientes del panel | Página y animaciones, ofertas y combos, estadísticas | Pendiente; avisar al usuario antes de empezar |
| 7. Carrito y WhatsApp | El pedido se envía por WhatsApp; buscador | Pendiente |
| 8. Cierre y publicación | Revisión final, hosting y carga del catálogo por el dueño | Pendiente |

La publicación va al final.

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
| El panel se trabaja con commits directos en `desarrollo`, sin pull requests | Elegido por el usuario; cada porción se verifica antes del commit |
| Las pruebas usan una base local separada | Borran datos y el dueño ya podrá cargar los suyos |
| Solo una cuenta registrada como dueño puede escribir; el registro público está cerrado | Tener una sesión no alcanza para administrar la tienda |
| El panel tiene un diseño sobrio, con barra lateral y barra inferior en el teléfono | Maqueta aprobada por el usuario |
| Los productos nuevos se muestran primero, en el panel y en la tienda | Pedido del usuario; editarlos no cambia su lugar |
| Para guardar un borrador se exigen nombre y categoría | Evita productos sin clasificar en el listado; elegido por el usuario |
| El listado del panel tiene buscador por nombre | Pedido del usuario, para encontrar productos más rápido; el de la tienda sigue en la etapa 7 |

## Supuestos por confirmar con el dueño

- [ ] La cantidad exacta de stock no se muestra al público.
- [ ] Tres categorías principales (suplementos, indumentaria y accesorios), con
  subcategorías.
- [ ] Los precios se muestran sin centavos: en el catálogo real son todos enteros.
- [ ] Un producto admite hasta 8 fotos.
- [ ] Se puede publicar un producto con precio 0.

## Pendientes

**Del dueño**

- [x] Productos reales con precios: están en su catálogo en PDF
- [x] Cuenta de Instagram
- [x] Logo en JPEG; colores medidos: rojo `#E31E25` y gris `#4F4F4D`
- [x] Logo original en vector (PDF); llegó sin color y se le aplicaron los medidos
- [ ] Cargar productos, talles, colores, precios, stock y fotos cuando el panel esté
  publicado

**Del proyecto**

- [ ] Decidir si el repositorio pasa a ser privado
- [ ] Pasar las etapas terminadas a `main`
- [x] Crear `.env.example` a mano durante la etapa 3
- [ ] Comprobar `npm ci` y la compilación con Docker detenido
- [ ] Corregir el título vacío de la pestaña cuando falla una categoría o un producto
- [ ] Traducir los documentos de los cambios archivados
- [ ] Decidir si "Archivar" pide confirmación; hoy saca el producto de la tienda con
  un solo toque
- [ ] Decidir si la entrada "Resumen" del panel queda como "Pronto"
- [ ] Probar el rechazo de una cuenta ajena en cada pantalla del panel (tarea 9.1)
- [ ] Probar el sitio con un lector de pantalla
- [ ] Probar en un teléfono real, Safari y Firefox
- [ ] Definir frase de portada, lista de ofertas y combos, dirección y horarios
- [ ] Confirmar el nombre de las prendas que mencionan marcas de terceros
- [ ] Elegir hosting y dominio; `openspec/config.yaml` todavía indica Vercel, cuyo
  plan gratuito no admite uso comercial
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

### 2026-12-31

- Se entregaron cuatro porciones de `panel-admin` (U3a a U3d): reglas de edición,
  guardado atómico, listado y editor con buscador, y publicar, archivar y restaurar.
  Van 10 de 25. El usuario hizo los commits y aplicó las migraciones.
- El usuario probó la publicación de un producto y todo funcionó.
- Última verificación: 557 tests de reglas y componentes, 405 de base de datos, 181
  de navegador (incluyen la compilación), lint y tipos, todo sin errores.
- Fallas intermitentes, vistas una vez cada una: un test de `npm test` que no se
  llegó a identificar y uno de navegador del menú de la tienda. Al repetir, pasaron.
- No se hicieron revisiones nativas de estos cambios.

### 2026-12-30

- Se terminó `catalog-persistence` (fotos y catálogo de demostración) y se archivó.
- Se aplicó la identidad visual, con menú de teléfono y tarjetas en 3D.
- Se planificó el panel (`panel-admin`, 25 porciones) y se entregaron las primeras
  seis: entorno de pruebas separado, permisos en la base, cuenta del dueño, barrera
  de sesión, e ingreso con el marco del panel. El usuario ingresó con su cuenta local.
- Última verificación: 419 tests de reglas y componentes, 352 de base de datos, 164
  de navegador, lint, tipos y compilación, todo sin errores.
- Las revisiones nativas de estos cambios se omitieron por decisión del usuario.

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
