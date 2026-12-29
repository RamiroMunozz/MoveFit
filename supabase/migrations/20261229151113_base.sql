-- Esquema base del catálogo: tablas y sus reglas.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null
    constraint categories_slug_key unique
    constraint categories_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  position integer not null default 0,
  -- 'store' es el valor por defecto: una fila agregada a mano se conserva.
  origin text not null default 'store'
    constraint categories_origin_check check (origin in ('store', 'sample', 'demo'))
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  -- Null mientras un borrador no lo tenga.
  slug text
    constraint products_slug_key unique
    constraint products_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text not null default '',
  category_id uuid
    constraint products_category references public.categories (id),
  status text not null default 'draft'
    constraint products_status_check
      check (status in ('draft', 'published', 'archived')),
  -- De cero a dos opciones. El case va primero porque array_position falla con
  -- un arreglo de dos dimensiones.
  option_names text[] not null default '{}'
    constraint products_option_names_check check (
      case
        when array_ndims(option_names) is null then true
        when array_ndims(option_names) = 1 then
          cardinality(option_names) <= 2
          and array_position(option_names, null) is null
          and array_position(option_names, '') is null
        else false
      end
    ),
  position integer not null default 0,
  origin text not null default 'store'
    constraint products_origin_check check (origin in ('store', 'sample', 'demo'))
);

create table public.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  option_values text[] not null default '{}'
    constraint variants_option_values_check check (
      case
        when array_ndims(option_values) is null then true
        when array_ndims(option_values) = 1 then
          cardinality(option_values) <= 2
          and array_position(option_values, null) is null
          and array_position(option_values, '') is null
        else false
      end
    ),
  -- numeric, porque una columna integer redondearía una fracción antes de
  -- cualquier check. Los límites superiores también rechazan NaN e infinito.
  price_centavos numeric not null
    constraint variants_price_check check (
      price_centavos = trunc(price_centavos)
      and price_centavos between 0 and 9007199254740991
    ),
  stock numeric not null default 0
    constraint variants_stock_check
      check (stock = trunc(stock) and stock between 0 and 1000000),
  in_stock boolean generated always as (stock > 0) stored,
  is_active boolean not null default true,
  position integer not null default 0
);

-- Sin opciones toda combinación es '{}', así que también admite una sola
-- variante activa.
create unique index variants_active_combination
  on public.variants (product_id, option_values)
  where is_active;

alter table public.products
  add constraint products_published_complete check (
    status <> 'published'
    or (slug is not null and category_id is not null and description ~ '\S')
  );

-- Contiene lo que la API no debe exponer como tablas ni funciones.
create schema private;
revoke all on schema private from public;

-- Cada variante activa de un producto publicado tiene un valor por opción. Se
-- verifica al confirmar, así una opción y sus variantes pueden cambiar en una
-- transacción. Las variantes inactivas conservan su forma e id anteriores.
create function private.check_variant_options() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  target uuid;
begin
  if tg_table_name = 'products' then
    target := new.id;
  else
    target := new.product_id;
  end if;

  if exists (
    select 1
    from public.products p
    join public.variants v on v.product_id = p.id
    where p.id = target and p.status = 'published' and v.is_active
      and cardinality(v.option_values) <> cardinality(p.option_names)
  ) then
    raise exception 'el producto % tiene una variante activa sin un valor por opción', target
      using errcode = 'check_violation', constraint = 'variants_match_options';
  end if;
  return null;
end
$$;
revoke all on function private.check_variant_options() from public;

create constraint trigger products_variant_options
  after insert or update on public.products
  deferrable initially deferred
  for each row execute function private.check_variant_options();

create constraint trigger variants_variant_options
  after insert or update on public.variants
  deferrable initially deferred
  for each row execute function private.check_variant_options();

-- Toda base de datos tiene las tres categorías principales, en el orden del
-- catálogo de muestra.
insert into public.categories (slug, name, position) values
  ('suplementos', 'Suplementos', 0),
  ('indumentaria', 'Indumentaria', 1),
  ('accesorios', 'Accesorios', 2);

-- Acceso público. Supabase concede por defecto las tablas nuevas a los roles de
-- la API, así que primero se revoca todo y solo se conceden columnas nombradas.
revoke all on public.categories, public.products, public.variants
  from public, anon, authenticated, service_role;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.variants enable row level security;

-- Sin permiso sobre stock, status ni is_active: se deniega seleccionar, filtrar
-- y ordenar por ellas, y también select=*.
grant select (id, slug, name, position) on public.categories to anon;
grant select (id, slug, name, description, category_id, option_names, position, origin)
  on public.products to anon;
grant select (id, product_id, option_values, price_centavos, in_stock, position)
  on public.variants to anon;

grant usage on schema private to anon;

-- La única definición de "los visitantes pueden ver este producto". Se ejecuta
-- como el dueño de las tablas: la seguridad por filas no aplica dentro y las
-- políticas no recurren. La API no expone el esquema private.
create function private.is_visible(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.products p
    where p.id = target and p.status = 'published'
      and exists (
        select 1 from public.variants v
        where v.product_id = p.id and v.is_active
      )
  )
$$;
revoke all on function private.is_visible(uuid) from public;
grant execute on function private.is_visible(uuid) to anon;

create policy "visitors read categories" on public.categories
  for select to anon using (true);
create policy "visitors read visible products" on public.products
  for select to anon using (private.is_visible(id));
create policy "visitors read active variants" on public.variants
  for select to anon using (is_active and private.is_visible(product_id));
