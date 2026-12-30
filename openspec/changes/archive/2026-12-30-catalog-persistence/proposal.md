# Propuesta: persistencia del catálogo

## Intención

El catálogo público se sirve desde una base de datos Supabase local en lugar de desde el código, con un modelo de datos que más adelante el dueño de la tienda podrá administrar por sí mismo.

Hoy todos los productos viven en un archivo TypeScript, así que cualquier cambio necesita un desarrollador. El dueño cargará todo el catálogo real desde el panel de administración (etapa 5). Ese panel necesita una base de datos, reglas de acceso y un modelo que contemple marca, subcategorías y varias imágenes. Este cambio entrega esa base, además de un catálogo demo local para que el usuario pueda mostrarle el proyecto al dueño. **No entrega el catálogo definitivo ni una forma de editarlo.**

Para los visitantes, las páginas existentes siguen funcionando. Ganan páginas de subcategoría, la marca en los productos que la tienen y una galería de imágenes.

## Alcance

### Incluido

- Entorno local de Supabase con migraciones versionadas, permisos explícitos y seguridad por filas (RLS).
- Un adaptador de Supabase detrás del puerto `CatalogRepository` existente, verificado por la misma suite de contrato que el adaptador en memoria.
- Modelo ampliado con marca opcional, subcategoría opcional y cero o más imágenes ordenadas.
- Páginas y navegación de subcategorías, presentación de la marca y galería de imágenes.
- Imágenes de productos en Supabase Storage, con el marcador de posición actual como alternativa.
- Borradores que se pueden guardar incompletos y quedan ocultos para los visitantes.
- Datos iniciales ficticios en el repositorio, un comando separado de pruebas de base de datos y una página de error en español para los fallos de la fuente de datos.
- Un [catálogo demo local](#catálogo-demo-local): un comando separado que carga y elimina productos de relleno desde un archivo que nunca se versiona.

### Excluido

| Aplazado | Dónde |
|---|---|
| Identidad visual de la marca | Etapa 4 |
| Panel de administración, inicio de sesión y acceso de escritura del dueño | Etapa 5 |
| Carrito y pedido por WhatsApp | Etapa 6 |
| Supabase alojado y despliegue | Etapa 7, una vez terminado el proyecto |
| Datos definitivos del catálogo | El dueño los carga y corrige desde el panel |
| Publicar la demo o mostrarla desde otra máquina | No autorizado; requiere su propia decisión |
| Combos, búsqueda, precios de oferta | Más adelante, cada uno con su propia propuesta |

No hay ninguna operación remota autorizada. El pago en línea sigue fuera del alcance de la v1.

## Decisiones y supuestos

### Decisiones del usuario (cerradas)

- Una base de datos Supabase local detrás del puerto existente, con RLS e imágenes de productos en Storage.
- La marca, las imágenes múltiples y las subcategorías forman parte de este cambio.
- El dueño carga el catálogo definitivo desde el panel: productos, talles, colores, precios, stock y fotos.
- Hasta entonces, los productos del catálogo del dueño que estén completos se cargan como relleno, para poder mostrarle el proyecto.
- Los combos quedan aplazados.
- Nada se publica hasta que el proyecto esté terminado. El avance se le muestra al dueño con capturas o videos.

La tercera y la cuarta decisión **reemplazan** la sección de carga de datos reales y la porción 5 de `explore.md`.

### Supuestos de trabajo (reversibles, no son decisiones del usuario)

| Supuesto | Si es incorrecto |
|---|---|
| Persistir primero el modelo actual y luego ampliarlo | Menos migraciones, pero los problemas de base de datos y de modelo aparecen juntos |
| Un nivel de subcategoría bajo las tres categorías principales (por ejemplo, Indumentaria > Mujer, Hombre) | Cambian la regla de profundidad, la navegación y el filtro del listado |
| La subcategoría es opcional, y listar la categoría superior incluye los productos de sus subcategorías | Cambian la regla de listado y los casos del contrato |
| La marca es opcional | Los productos sin marca necesitan un valor antes de publicarse |
| Las imágenes son opcionales, con el marcador de posición como alternativa | Publicar necesita una verificación de imágenes |
| `npm test` sigue sin Docker; las pruebas de base de datos usan un comando separado | Cada colaborador necesita Docker para cualquier prueba |
| La demo sigue las reglas de la sección siguiente | Cambia la regla afectada; solo se toca la porción 6 |

## Catálogo demo local

El usuario pidió la demo. **Las reglas siguientes son supuestos de trabajo, no decisiones del usuario.**

| Tema | Regla |
|---|---|
| Carga | Un comando separado y explícito. La preparación normal y las pruebas automatizadas usan solo datos ficticios |
| Privacidad | El repositorio es público, así que el archivo de datos demo y las fotos de productos están ignorados por git y quedan en esta máquina |
| Partes versionadas | El cargador, su formato de archivo validado y un pequeño ejemplo ficticio |
| Contenido | Solo lo que indica el origen. Un producto sin talles ni colores impresos se carga con las opciones que tiene; no se inventa nada como hecho |
| Stock | Un valor provisorio explícito de demostración, porque el origen no tiene stock |
| Descripciones | Reescritas sin afirmaciones sobre salud o rendimiento |
| Aviso | Un aviso visible en español indica que los productos, los precios y la disponibilidad son de demostración |
| Repetible | Ejecutarlo de nuevo da el mismo resultado, sin duplicados |
| Removible | Un comando elimina los datos demo antes de que el dueño cargue los datos definitivos, y no toca los demás datos |
| Alcance | Solo esta máquina |

El diseño debe decidir cómo sabe el sitio que hay datos demo cargados, para que siempre aparezca el aviso correcto.

## Datos administrados por el dueño

El modelo debe permitir que la etapa 5 agregue un editor sin cambiar el código por cada valor nuevo.

| Regla | Consecuencia |
|---|---|
| Las opciones, los valores, las marcas, las subcategorías, las imágenes, el stock y el estado de publicación son datos | Ningún talle, color, sabor ni marca aparece como constante de código ni como enum de la base de datos. El conjunto de estados de publicación (borrador, publicado, archivado) es fijo; el estado de cada producto es un dato |
| Las tres categorías principales siguen fijas en este cambio | Son filas, y la navegación las lee del repositorio |
| Un borrador puede estar incompleto | Se puede guardar sin variantes, marca, subcategoría ni imágenes |
| La publicación exige un producto válido | Los visitantes nunca ven un producto sin una variante activa |
| El orden de presentación se almacena | Categorías, productos, variantes e imágenes tienen una posición |
| Las variantes conservan identificadores estables | Se desactivan en lugar de eliminarse, para que los carritos futuros puedan referirse a ellas |

El diseño debe decidir qué campos puede dejar vacíos un borrador y dónde se exige que la publicación esté completa.

## Capabilities

### New Capabilities

- `catalog-persistence`: almacenamiento durable del catálogo, acceso público de lectura limitado a los datos publicados, sin escrituras públicas, protección del stock exacto y de los borradores, almacenamiento de borradores, almacenamiento de imágenes, datos iniciales ficticios y comportamiento cuando la fuente de datos falla o no está configurada.
- `demo-catalog`: carga, validación, repetición y eliminación de los datos demo locales, su exclusión del control de versiones y sus reglas de contenido.

### Modified Capabilities

- `catalog-browsing`:
  - "Organización del catálogo": tres categorías principales, ahora con subcategorías opcionales.
  - "Páginas de categoría" y "Navegación del catálogo": páginas de subcategoría, y listados de la categoría superior que incluyen los descendientes.
  - "Listado de productos" y "Detalle del producto": marca opcional; imágenes ordenadas con un marcador de posición como alternativa.
  - "Navegación accesible": operación de la galería y textos alternativos.
  - "Aviso y contenido de los datos de muestra": la regla de solo datos ficticios se mantiene para todos los datos del repositorio. El modo demo local tiene su propia regla: se permiten marcas reales y fotos de productos, las afirmaciones sobre salud y rendimiento siguen prohibidas y el aviso de demostración es obligatorio.
  - "Cobertura de los datos de muestra": agrega casos de marca, subcategoría e imágenes, con marcas ficticias e imágenes neutras.
- `project-tooling`: "Comandos del proyecto", "Instalación reproducible" y "README para colaboradores" incorporan el requisito previo de Docker, los comandos de la base de datos local, el comando de pruebas de base de datos y los comandos de la demo. "Higiene del repositorio" agrega los datos y las fotos demo a los archivos ignorados.

**Sin cambios:** los requisitos de `domain-isolation`, el formato de precio con dos decimales y la regla de que compilar no necesita base de datos ni secretos.

## Enfoque

1. **Demostrar primero la paridad.** Persistir el modelo actual y ejecutar la suite de contrato sin cambios contra ambos adaptadores. Ampliar el modelo solo después de que ambos pasen.
2. **Mantener el dominio independiente.** El código de Supabase queda en `src/adapters/supabase`. Las páginas siguen usando el puerto y no conocen la fuente.
3. **Leer con privilegios bajos.** El servidor usa la clave publicable, así que se aplica RLS. La clave secreta la usan solo los scripts locales de seed, demo y pruebas, nunca la aplicación.
4. **Ocultar el stock exacto en la base de datos.** Recomendado: una columna generada `in_stock`, permisos por columna que omiten `stock` y RLS. La fase de diseño toma la decisión final.
5. **Ocultar los borradores en la base de datos.** Las lecturas públicas devuelven solo productos publicados y sus variantes activas. El filtro de la aplicación no es la única barrera.
6. **Fallar de forma visible.** Una configuración ausente o un fallo de la base de datos produce un error, nunca un 404 ni un reemplazo silencioso por datos de muestra.
7. **Agregar marca y subcategorías, y después imágenes.** Cada paso actualiza a la vez el dominio, ambos adaptadores, una migración y las páginas.
8. **Cargar la demo al final.** El cargador necesita el modelo completo. Valida el archivo completo antes de escribir nada y se prueba solo con el ejemplo ficticio.

**TDD:** cada comportamiento empieza con una prueba que se observó fallar. El comando de base de datos falla de forma visible cuando el entorno está detenido; nunca omite pruebas. Las reglas de acceso tienen pruebas negativas a través de la API con la clave publicable. Playwright sigue con un solo worker.

### Porciones y tamaño

Son estimaciones de líneas propias confirmadas, sin contar el lockfile ni los datos demo locales. La fase de tareas hace el pronóstico vinculante.

| Porción | Contenido | Líneas |
|---|---|---|
| 1 | Herramientas de Supabase, esquema base, permisos, RLS y pruebas de acceso | 300-400 |
| 2 | Adaptador de Supabase, paridad de contrato, composición, página de error, seed para e2e | 250-400 |
| 3 | Marca | 150-200 |
| 4 | Subcategorías: regla de listado, páginas y navegación | 250-350 |
| 5 | Imágenes: Storage, galería, alternativa, configuración de imágenes | 300-400 |
| 6 | Demo: cargador, formato de archivo, ejemplo ficticio, eliminación, aviso y pruebas | 250-400 |

Total: unas 1.500-2.150 líneas, con documentación y especificaciones actualizadas en cada porción. El cambio en conjunto supera el límite de revisión de 400 líneas, por lo que **el usuario debe aprobar la división en porciones antes de apply** (`ask-on-risk`). Las porciones son commits en `desarrollo`; no hay ramas de funcionalidad.

## Affected Areas

| Área | Impacto | Descripción |
|------|---------|-------------|
| `supabase/` | Nuevo | Configuración local, migraciones, datos iniciales ficticios e imágenes neutras |
| `src/adapters/supabase/` | Nuevo | Adaptador para el puerto existente |
| `src/domain/catalog/` | Modificado | Marca, subcategoría e imágenes; semántica del listado |
| `src/adapters/in-memory/` | Modificado | Mismo modelo; datos ficticios ampliados |
| `src/composition/catalog.ts` | Modificado | Selección de la fuente sin reemplazo silencioso |
| `src/app/` | Modificado | Tarjeta, galería, navegación, páginas de subcategoría, `error.tsx` |
| `next.config.ts` | Modificado | Imágenes desde el Storage local |
| `tests/`, `vitest.config.mts`, `playwright.config.ts` | Modificado | Pruebas de contrato, de acceso y e2e; comando de base de datos |
| Cargador de la demo y ejemplo ficticio (ubicación definida en el diseño) | Nuevo | Valida, carga y elimina los datos demo |
| `.gitignore` | Modificado | Estado local de Supabase, archivo de datos demo y fotos |
| `package.json`, lockfile | Modificado | Cliente y CLI de Supabase; scripts nuevos |
| `README.md`, `openspec/config.yaml` | Modificado | Requisitos previos, comandos y estado actual |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|--------|--------------|------------|
| Docker no está en ejecución, lo que bloquea todo el trabajo de base de datos | Alta | Verificarlo antes de la porción 1. Su daemon estaba apagado en la última comprobación |
| La CLI de Supabase se comporta de forma inesperada en este Windows | Media | Verificar inicio, reinicio y detención antes de escribir el esquema |
| El stock exacto o los borradores se filtran por un permiso o una política erróneos | Media | Revocar primero, conceder explícitamente y probar las lecturas denegadas |
| Las políticas de productos y variantes se referencian entre sí y entran en recursión | Media | Lo resuelve el diseño; una prueba de acceso cubre el caso |
| Las fotos de un borrador las puede abrir cualquiera que tenga la URL, si el bucket es público | Media | El diseño elige acceso público o privado; si es público, usar nombres imposibles de adivinar y documentar el límite |
| Las pruebas de extremo a extremo ahora necesitan Docker, y no hay CI | Alta | Documentarlo; mantener `npm test` sin Docker |
| Los dos adaptadores divergen | Baja | Una sola suite de contrato se ejecuta contra ambos |
| Un nivel de subcategoría es demasiado poco para la indumentaria | Media | Guardar la jerarquía como datos; confirmarlo con el dueño antes de la porción 4 |
| El modelo no se adapta al panel | Media | Aplicar las reglas de datos administrados por el dueño; la propuesta de la etapa 5 vuelve a revisarlas |
| Datos de clientes o secretos llegan al repositorio público | Media | Agregar las reglas de exclusión antes de crear el archivo demo; revisar los archivos versionados antes de cada commit; ningún artefacto con claves, teléfonos ni precios reales del catálogo |
| Los precios o la disponibilidad de la demo se toman como confirmados | Media | Aviso obligatorio, stock provisorio, solo uso local |
| Las pruebas de base de datos o e2e borran la demo, porque comparten una base de datos local | Alta | El diseño aísla los datos o documenta la recarga; recargar y revisar la demo antes de mostrarla |
| Eliminar la demo borra otros datos | Baja | La eliminación apunta solo a registros demo, y una prueba lo cubre |
| El archivo demo tiene errores de transcripción | Media | Validación del formato, más una revisión manual contra el origen |

## Plan de reversión

Solo se ve afectada una base de datos local con datos ficticios y demo. No hay sistema en producción ni datos de clientes que recuperar.

- **Datos demo:** ejecutar el comando de eliminación o reconstruir la base de datos local. El archivo demo local y las fotos quedan hasta que alguien los borre.
- **Una porción:** revertir sus commits en orden inverso (de 6 a 1) y reconstruir la base de datos local con las migraciones restantes. Eliminar los datos demo antes de revertir la porción 6 y conservar sus reglas de exclusión mientras existan los archivos locales.
- **Solo la fuente de datos:** revertir la porción 2 devuelve el sitio a la fuente en memoria y hace que las pruebas e2e vuelvan a no necesitar Docker. Primero hay que revertir las porciones 3 a 6.
- **Todo el cambio:** revertir todas las porciones, detener el entorno local y quitar los valores env locales. Luego ejecutar lint, verificación de tipos, `npm test`, e2e y compilación.
- **Especificaciones:** si el cambio se archivó, revertir también los deltas fusionados.

Reconstruir la base de datos local borra todo lo que se haya escrito en ella a mano. **Esta reversión deja de ser suficiente cuando existan datos reales.** La etapa 7 debe definir copias de respaldo y migraciones hacia adelante.

## Dependencias

- Docker Desktop en ejecución durante apply.
- El usuario crea los archivos `.env*` a mano, incluido `.env.example`. Los agentes nunca los leen ni los escriben. El diseño enumera los nombres de las variables; `.env.example` no tiene valores secretos.
- Aprobación de la división en porciones por parte del usuario antes de apply.
- Para la porción 6, el catálogo del dueño como origen del archivo demo local. El cargador y sus pruebas no lo necesitan.

**Dependencia de la hoja de ruta:** el dueño solo podrá usar el panel cuando exista un entorno alojado. No puede acceder a una base de datos local. El usuario decidió publicar solo cuando el proyecto esté terminado, así que el dueño carga el catálogo definitivo en ese momento. Los datos demo deben eliminarse antes de que empiece, y los avisos de muestra y de demostración deben retirarse cuando los productos definitivos reemplacen esos datos.

## Preguntas abiertas

Ninguna bloquea las especificaciones ni el diseño.

| Pregunta | Para | Valor por defecto hasta la respuesta |
|---|---|---|
| ¿Los precios deben ocultar ",00"? El catálogo real usa pesos enteros | Dueño | Mantener dos decimales, como exige la especificación actual |
| ¿Alcanza un nivel de subcategoría, o la indumentaria necesita además una división como prendas superiores e inferiores? | Dueño | Un nivel. Se necesita antes de la porción 4 |

## Criterios de éxito

- [ ] La misma suite de contrato pasa contra los adaptadores en memoria y de Supabase.
- [ ] Las páginas de listado, categoría y producto se sirven desde la base de datos local, y un cambio de datos aparece en la siguiente solicitud sin recompilar.
- [ ] Con la clave publicable, leer el stock exacto, borradores, productos archivados o variantes inactivas falla o no devuelve nada, y toda escritura se rechaza.
- [ ] Un borrador sin variantes ni imágenes se puede almacenar y no es visible para los visitantes.
- [ ] Una marca, subcategoría, opción o valor nuevos aparecen en el sitio cambiando solo los datos.
- [ ] Una categoría superior lista sus propios productos y los de sus subcategorías; una subcategoría lista solo los suyos.
- [ ] Los productos sin marca, subcategoría o imagen se muestran correctamente, con el marcador de posición donde corresponde.
- [ ] Un fallo de la base de datos muestra una página de error en español con estado 500; un producto desconocido sigue devolviendo 404.
- [ ] `npm test` y la compilación pasan con Docker detenido y sin valores env; el comando de pruebas de base de datos falla claramente en ese estado.
- [ ] Lint, verificación de tipos, `npm test`, pruebas de base de datos, e2e y compilación pasan con el entorno en ejecución.
- [ ] Los datos del repositorio son ficticios, el aviso correspondiente está visible en todas las páginas del catálogo y no se versiona ningún secreto, dato de cliente ni foto demo.
- [ ] El comando de demo carga un archivo válido, y ejecutarlo dos veces da el mismo catálogo. Un archivo no válido se rechaza con un mensaje claro y no cambia nada.
- [ ] El comando de eliminación borra todos los datos demo y no cambia los demás datos.
- [ ] Con la demo cargada, todas las páginas del catálogo muestran el aviso de demostración, y ninguna descripción hace afirmaciones sobre salud o rendimiento.
- [ ] Ninguna prueba automatizada lee el archivo demo local ni necesita que exista.
- [ ] Se observó RED antes de GREEN en cada comportamiento nuevo.
- [ ] Cada porción se mantiene dentro de 400 líneas propias, o el usuario aprueba antes el exceso.
