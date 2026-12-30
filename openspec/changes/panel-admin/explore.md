## Exploración: panel-admin

Fecha: 2026-12-30. Sin cambios de código.

### Estado actual

- Esquema (4 migraciones): `categories` (un nivel con `padre_id`), `products` (slug, name, description, category_id, subcategoria_id, marca_id, status draft/published/archived, option_names máx. 2, position, origin), `variants` (option_values, price_centavos, stock, in_stock generado, is_active, position), `marcas`, `imagenes_producto` y el bucket privado `imagenes-producto` (5 MB; JPEG, PNG, WebP).
- Permisos: solo `anon` lee, con RLS y `private.is_visible`. `authenticated` y `service_role` no tienen permisos (lo exige `tests/db/schema.test.ts`). No hay políticas de escritura en tablas ni en Storage.
- Auth: activado en `supabase/config.jsonc` solo para generar claves. Registro abierto, contraseña mínima 6. No está instalado `@supabase/ssr` ni existe `proxy.ts`.
- Dominio: `CatalogRepository` es solo de lectura pública. `ProductRecord`, `publishProduct`, `createProduct` y `Centavos` son reutilizables.
- Escritura: solo `scripts/catalog/store.ts` (conexión directa y local). Los comandos demo validan con Zod y suben fotos con la clave secreta.
- Las tres categorías principales están fijas en `store.ts`, `archivo-demo.ts` y la migración base.
- Rutas: `app/(catalog)/...`; `app/imagenes/[...ruta]` lee con la clave publicable (un borrador responde 404) y cachea 1 h.
- Diseño (`c6de6e7`): tokens de marca, Saira, `.boton`, reutilizables en el panel.

### Enfoques

| Tema | Recomendado (costo) | Descartado |
|---|---|---|
| Autorización | Sesión del dueño + RLS + tabla de administradores (medio) | Clave secreta en el servidor; `authenticated using (true)` |
| Guardado | Función RPC `security invoker`, transaccional (medio) | Varias llamadas REST (no atómicas); Postgres directo (elude RLS) |
| Fotos | Reducir en el navegador y subir directo a Storage (medio) | Por server action (límites de 1 MB en Next y unos 4,5 MB en Netlify) |
| Interfaz | Server Components + server actions (medio) | SPA con supabase-js |

### Next 16 y alojamiento

- `middleware` es ahora `proxy` (`src/proxy.ts`): refresca la sesión y redirige, pero no es la barrera de seguridad.
- Cada server action es un POST público: debe autenticar y autorizar por sí misma.
- Verificar la sesión con `getClaims()`, no con `getSession()`.
- Netlify: 6 MB de carga útil por función y 60 s. Las cuotas del plan gratis de Supabase provienen de terceros y están sin verificar.
- `openspec/config.yaml` todavía menciona Vercel.

### Riesgos de seguridad

1. Registro abierto: desactivarlo y autorizar por lista, no por rol.
2. Server actions y RPC sin control propio; revocar `EXECUTE` de la RPC a `public` y `anon`.
3. Contraseña débil; configurar también el proyecto publicado.
4. No servir borradores por `/imagenes` (`Cache-Control: public`) ni permitir que la CDN comparta cookies.
5. Fotos compartidas por hash: borrar solo sin referencias.
6. La clave secreta no debe llegar a la aplicación ni a Netlify.
7. Metadatos de ubicación en las fotos: recodificar.

### Riesgos operativos

- Lo creado desde el panel es `store`: `db:reset`, `test:db` y `test:e2e` se negarán a correr. Resolver primero el aislamiento de la base de pruebas.
- `db:reset` borra la cuenta del dueño local: hace falta un comando que la recree.
- Desde un teléfono en la red local, `127.0.0.1` no es accesible y `crypto.subtle` exige contexto seguro. Las fotos HEIC requieren prueba real.
- El plan gratis no tiene copias de seguridad.

### Etapas posteriores

Oferta como columna opcional; combos en tablas propias que referencian variantes. Por eso conviene archivar y desactivar en vez de borrar, y conservar los ids.

### Cortes propuestos (TDD estricto; estimación gruesa de 3.500 a 5.000 líneas)

0. Aislamiento de la base de pruebas.
1. Dueño y sesión: administradores, registro desactivado, alta, proxy, ingreso y salida, `/panel` vacío, pruebas RLS.
2. Listado y edición básica de productos.
3. Opciones, variantes y stock con RPC.
4. Fotos y vista previa de borradores.
5. Categorías, subcategorías y marcas.

La publicación queda fuera de este cambio.

### Decisiones de producto pendientes

1. Alcance de «cualquier característica»: atributos libres y más de dos opciones.
2. Forma de ingreso del dueño, recuperación de acceso y cantidad de cuentas.
3. Precio por producto o por variante; centavos o pesos enteros.
4. Stock con cantidad o solo «hay / no hay».
5. Gestión de categorías principales.
6. Eliminar o solo archivar.
7. Borrador y vista previa.
8. Fotos: cantidad máxima, recorte, texto alternativo.
9. Orden manual de productos.
