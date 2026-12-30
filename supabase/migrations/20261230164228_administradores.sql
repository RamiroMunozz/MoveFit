-- El dueño: una sola cuenta registrada como administradora y lo que puede hacer
-- con su sesión. Estar autenticado no alcanza.

create table private.administradores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  -- Un valor fijo y único: admite como máximo una fila.
  unico boolean not null default true
    constraint administradores_unico unique
    constraint administradores_unico_valor check (unico),
  creado_en timestamptz not null default now()
);

-- Ningún rol de la API la lee ni la escribe: la registra el comando local de la
-- cuenta del dueño, con la conexión directa.
revoke all on private.administradores
  from public, anon, authenticated, service_role;
alter table private.administradores enable row level security;

-- Se consulta la tabla y no el token: quitar la fila corta el acceso en la
-- operación siguiente.
create function private.es_administrador() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from private.administradores
    where usuario_id = (select auth.uid())
  )
$$;
revoke all on function private.es_administrador() from public;
grant usage on schema private to authenticated;
grant execute on function private.es_administrador() to authenticated;

-- Para que la aplicación pregunte: la API no expone el esquema private.
create function public.es_dueno() returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.es_administrador() $$;
-- Supabase concede por defecto las funciones nuevas de public a sus roles.
revoke all on function public.es_dueno()
  from public, anon, authenticated, service_role;
grant execute on function public.es_dueno() to authenticated;

-- Permisos por columna. Sin origin ni origen, así que lo que crea el dueño
-- siempre es 'store'. Sin borrado de productos ni de variantes: se archivan y se
-- desactivan.
grant select (id, slug, name, position, padre_id, es_principal),
  insert (id, slug, name, position, padre_id),
  update (name),
  delete
  on public.categories to authenticated;

-- El slug se escribe al crear y no cambia.
grant select (id, slug, name, description, category_id, subcategoria_id,
    categoria_es_principal, marca_id, status, option_names, position),
  insert (id, slug, name, description, category_id, subcategoria_id, marca_id,
    status, option_names, position),
  update (name, description, category_id, subcategoria_id, marca_id, status,
    option_names, position)
  on public.products to authenticated;

-- Una variante no cambia de producto.
grant select (id, product_id, option_values, price_centavos, stock, in_stock,
    is_active, position),
  insert (product_id, option_values, price_centavos, stock, is_active,
    position),
  update (option_values, price_centavos, stock, is_active, position)
  on public.variants to authenticated;

grant select (id, nombre),
  insert (id, nombre),
  update (nombre),
  delete
  on public.marcas to authenticated;

grant select (id, producto_id, ruta, texto_alternativo, posicion),
  insert (producto_id, ruta, texto_alternativo, posicion),
  update (texto_alternativo, posicion),
  delete
  on public.imagenes_producto to authenticated;

-- Los permisos anteriores valen para toda cuenta autenticada; las políticas los
-- limitan al dueño. La subconsulta evalúa es_administrador una vez por consulta.
create policy "el dueño administra categorias" on public.categories
  for all to authenticated
  using ((select private.es_administrador()))
  with check ((select private.es_administrador()));
create policy "el dueño administra productos" on public.products
  for all to authenticated
  using ((select private.es_administrador()))
  with check ((select private.es_administrador()));
create policy "el dueño administra variantes" on public.variants
  for all to authenticated
  using ((select private.es_administrador()))
  with check ((select private.es_administrador()));
create policy "el dueño administra marcas" on public.marcas
  for all to authenticated
  using ((select private.es_administrador()))
  with check ((select private.es_administrador()));
create policy "el dueño administra imagenes" on public.imagenes_producto
  for all to authenticated
  using ((select private.es_administrador()))
  with check ((select private.es_administrador()));

-- Archivos. El dueño lee todos los del bucket, también los de borradores.
create policy "el dueño lee imagenes"
  on storage.objects
  for select to authenticated using (
    bucket_id = 'imagenes-producto' and (select private.es_administrador())
  );

-- Solo sube archivos de la tienda. La URL firmada de subida también exige este
-- permiso. Sin política de actualización: un archivo guardado no se reemplaza.
create policy "el dueño sube imagenes de la tienda"
  on storage.objects
  for insert to authenticated with check (
    bucket_id = 'imagenes-producto' and (select private.es_administrador())
    and name ~ '^store/[0-9a-f]{64}\.(jpg|png|webp)$'
  );

-- Solo borra un archivo de la tienda que ningún registro usa. El dueño ve todos
-- los registros, así que la subconsulta no omite ninguna referencia.
create policy "el dueño borra imagenes sin uso"
  on storage.objects
  for delete to authenticated using (
    bucket_id = 'imagenes-producto' and (select private.es_administrador())
    and name like 'store/%'
    and not exists (
      select 1 from public.imagenes_producto i
      where i.ruta = storage.objects.name
    )
  );
