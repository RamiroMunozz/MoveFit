-- Marcas de productos y sus reglas de acceso.

create table public.marcas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null
    constraint marcas_nombre_no_vacio check (nombre ~ '\S'),
  -- 'store' es el valor por defecto: una fila agregada a mano se conserva.
  origen text not null default 'store'
    constraint marcas_origen_check check (origen in ('store', 'sample', 'demo'))
);

-- "Marca" y "marca" son la misma.
create unique index marcas_nombre_unico on public.marcas (lower(nombre));

-- Opcional: un producto puede no tener marca.
alter table public.products
  add column marca_id uuid
    constraint products_marca references public.marcas (id);

-- Como en el esquema base: primero se revocan los permisos por defecto.
revoke all on public.marcas from public, anon, authenticated, service_role;
alter table public.marcas enable row level security;

grant select (id, nombre) on public.marcas to anon;
grant select (marca_id) on public.products to anon;

-- La subconsulta se ejecuta con la seguridad por filas del visitante, así que
-- solo encuentra productos visibles. No hay recursión: la política de products
-- no consulta esta tabla.
create policy "visitantes leen marcas de productos visibles" on public.marcas
  for select to anon using (
    exists (select 1 from public.products p where p.marca_id = marcas.id)
  );
