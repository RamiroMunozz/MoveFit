-- Imágenes de productos: registros, bucket privado y reglas de acceso.

create table public.imagenes_producto (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null
    constraint imagenes_producto_producto
      references public.products (id) on delete cascade,
  -- <origen>/<sha256 del contenido>.<extensión>. La ruta de la aplicación
  -- verifica la misma expresión. Dos productos pueden compartir un archivo.
  ruta text not null
    constraint imagenes_producto_ruta_formato
      check (ruta ~ '^(store|sample|demo)/[0-9a-f]{64}\.(jpg|png|webp)$'),
  -- Null cuando no se describió la imagen.
  texto_alternativo text
    constraint imagenes_producto_texto_no_vacio check (texto_alternativo ~ '\S'),
  posicion integer not null default 0
);

-- Como en el esquema base: primero se revocan los permisos por defecto.
revoke all on public.imagenes_producto
  from public, anon, authenticated, service_role;
alter table public.imagenes_producto enable row level security;

grant select (id, producto_id, ruta, texto_alternativo, posicion)
  on public.imagenes_producto to anon;

create policy "visitantes leen imagenes de productos visibles"
  on public.imagenes_producto
  for select to anon using (private.is_visible(producto_id));

-- Privado: un bucket público serviría cualquier archivo por su URL, sea cual sea
-- el estado del producto. SVG queda afuera porque puede ejecutar código.
insert into storage.buckets
  (id, name, public, file_size_limit, allowed_mime_types)
values (
  'imagenes-producto', 'imagenes-producto', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
);

-- La subconsulta se ejecuta con la seguridad por filas del visitante, así que la
-- imagen de un borrador no coincide con nada. No hay políticas de inserción,
-- actualización ni borrado.
create policy "visitantes leen imagenes de productos visibles"
  on storage.objects
  for select to anon using (
    bucket_id = 'imagenes-producto' and exists (
      select 1 from public.imagenes_producto i
      where i.ruta = storage.objects.name
    )
  );
