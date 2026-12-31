-- Guardado atómico de productos: versión, costo, precio opcional en borradores y
-- las funciones que usa el panel. Las escrituras de varias filas pasan por ellas.

-- La versión detecta una pantalla desactualizada. Un costo null significa "no
-- cargado", nunca cero.
alter table public.products
  add column version integer not null default 1,
  add column costo_centavos numeric
    constraint products_costo_check check (
      costo_centavos = trunc(costo_centavos)
      and costo_centavos between 0 and 9007199254740991
    );

-- Un borrador puede no tener precio. Uno publicado no: lo exige el control
-- diferido de las variantes.
alter table public.variants alter column price_centavos drop not null;

create or replace function private.check_variant_options() returns trigger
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

  if exists (
    select 1
    from public.products p
    join public.variants v on v.product_id = p.id
    where p.id = target and p.status = 'published' and v.is_active
      and v.price_centavos is null
  ) then
    raise exception 'el producto % tiene una variante activa sin precio', target
      using errcode = 'check_violation', constraint = 'variants_published_price';
  end if;
  return null;
end
$$;

-- El dueño completa la dirección que falta, pero no cambia una asignada: se
-- comparte y no debe romperse. No limita a los comandos locales.
create function private.conservar_slug() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  raise exception 'la dirección web de un producto no cambia'
    using errcode = 'check_violation', constraint = 'products_slug_estable';
end
$$;
revoke all on function private.conservar_slug() from public;

create trigger products_slug_estable
  before update of slug on public.products
  for each row
  when (current_user = 'authenticated' and old.slug is not null
    and new.slug is distinct from old.slug)
  execute function private.conservar_slug();

grant select (version, costo_centavos),
  insert (costo_centavos),
  update (slug, version, costo_centavos)
  on public.products to authenticated;

-- Qué impide publicar, con los datos que tendrá el producto y sus variantes
-- guardadas. El panel usa los mismos códigos, en el mismo orden.
create function private.faltantes(
  p_producto uuid,
  p_nombre text,
  p_descripcion text,
  p_categoria uuid
) returns text[]
language sql stable security invoker set search_path = ''
as $$
  select array_remove(array[
    case when p_nombre !~ '\S' then 'nombre' end,
    case when p_descripcion !~ '\S' then 'descripcion' end,
    case when p_categoria is null then 'categoria' end,
    case when exists (
      select 1 from public.variants
      where product_id = p_producto and is_active and price_centavos is null
    ) then 'precio' end,
    case when not exists (
      select 1 from public.variants
      where product_id = p_producto and is_active
    ) then 'variante' end
  ], null)
$$;
revoke all on function private.faltantes(uuid, text, text, uuid) from public;
grant execute on function private.faltantes(uuid, text, text, uuid)
  to authenticated;

-- La primera dirección libre: la pedida o con "-2", "-3"… Quien la llama toma
-- antes el bloqueo de las direcciones.
create function private.direccion_libre(p_base text) returns text
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  candidata text := p_base;
  numero integer := 1;
begin
  while exists (select 1 from public.products where slug = candidata) loop
    numero := numero + 1;
    candidata := p_base || '-' || numero;
  end loop;
  return candidata;
end
$$;
revoke all on function private.direccion_libre(text) from public;
grant execute on function private.direccion_libre(text) to authenticated;

-- Alta con p_version null; si no, edición de esa versión. El precio vale para
-- todas las variantes. El stock es el de la única variante de un producto sin
-- opciones: con opciones no se toca.
create function public.guardar_producto(
  p_id uuid,
  p_version integer,
  p_datos jsonb
) returns jsonb
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  producto record;
  v_nombre text := p_datos ->> 'nombre';
  v_descripcion text := p_datos ->> 'descripcion';
  v_categoria uuid := p_datos ->> 'categoria_id';
  v_subcategoria uuid := p_datos ->> 'subcategoria_id';
  v_marca uuid := p_datos ->> 'marca_id';
  v_precio numeric := p_datos ->> 'precio';
  v_costo numeric := p_datos ->> 'costo';
  v_stock numeric := p_datos ->> 'stock';
  v_slug text;
  v_version integer;
  v_faltantes text[];
begin
  if not private.es_administrador() then
    raise exception 'no_autorizado' using errcode = 'P0001';
  end if;

  if p_version is null then
    -- Serializa las altas: un envío repetido no duplica el producto y dos
    -- nombres iguales no eligen la misma dirección.
    perform pg_advisory_xact_lock(hashtextextended('products.slug', 0));

    select slug, version into producto from public.products where id = p_id;
    if found then
      return jsonb_build_object(
        'id', p_id, 'slug', producto.slug, 'version', producto.version);
    end if;

    v_slug := private.direccion_libre(p_datos ->> 'slug');
    -- Sin status ni option_names: nace como borrador sin opciones.
    insert into public.products
      (id, slug, name, description, category_id, subcategoria_id, marca_id,
       costo_centavos)
    values
      (p_id, v_slug, v_nombre, v_descripcion, v_categoria, v_subcategoria,
       v_marca, v_costo);
    insert into public.variants (product_id, price_centavos, stock)
    values (p_id, v_precio, v_stock);

    return jsonb_build_object('id', p_id, 'slug', v_slug, 'version', 1);
  end if;

  select slug, version, status, option_names, name, description, category_id
    into producto from public.products where id = p_id for update;
  if not found or producto.version <> p_version then
    raise exception 'version_desactualizada' using errcode = 'P0001';
  end if;

  update public.variants set price_centavos = v_precio where product_id = p_id;
  if cardinality(producto.option_names) = 0 then
    update public.variants set stock = v_stock
      where product_id = p_id and is_active;
    if not found then
      insert into public.variants (product_id, price_centavos, stock)
      values (p_id, v_precio, v_stock);
    end if;
  end if;

  -- Antes de escribir el producto, para decir qué falta en lugar de fallar en
  -- una restricción. La excepción deshace las variantes.
  if producto.status = 'published' then
    v_faltantes := private.faltantes(p_id, v_nombre, v_descripcion, v_categoria);
    if cardinality(v_faltantes) > 0 then
      raise exception 'no_publicable' using errcode = 'P0001',
        detail = jsonb_build_object('faltantes', v_faltantes)::text;
    end if;
  end if;

  v_slug := producto.slug;
  if v_slug is null then
    perform pg_advisory_xact_lock(hashtextextended('products.slug', 0));
    v_slug := private.direccion_libre(p_datos ->> 'slug');
  end if;

  update public.products set
    slug = v_slug,
    name = v_nombre,
    description = v_descripcion,
    category_id = v_categoria,
    subcategoria_id = v_subcategoria,
    marca_id = v_marca,
    costo_centavos = v_costo,
    version = version + 1
  where id = p_id
  returning version into v_version;

  return jsonb_build_object('id', p_id, 'slug', v_slug, 'version', v_version);
end
$$;

-- Borrador a publicado, borrador o publicado a archivado, y archivado a
-- borrador. Devuelve la versión nueva.
create function public.cambiar_estado_producto(
  p_id uuid,
  p_version integer,
  p_estado text
) returns integer
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  producto record;
  v_version integer;
  v_faltantes text[];
begin
  if not private.es_administrador() then
    raise exception 'no_autorizado' using errcode = 'P0001';
  end if;

  select slug, version, status, option_names, name, description, category_id
    into producto from public.products where id = p_id for update;
  if not found or producto.version <> p_version then
    raise exception 'version_desactualizada' using errcode = 'P0001';
  end if;

  if (producto.status, p_estado) not in (
    ('draft', 'published'), ('draft', 'archived'), ('published', 'archived'),
    ('archived', 'draft')
  ) then
    raise exception 'transicion_no_valida' using errcode = 'P0001';
  end if;

  if p_estado = 'published' then
    v_faltantes := private.faltantes(
      p_id, producto.name, producto.description, producto.category_id);
    if cardinality(v_faltantes) > 0 then
      raise exception 'no_publicable' using errcode = 'P0001',
        detail = jsonb_build_object('faltantes', v_faltantes)::text;
    end if;
  end if;

  update public.products set status = p_estado, version = version + 1
  where id = p_id
  returning version into v_version;

  return v_version;
end
$$;

-- Supabase concede por defecto las funciones nuevas de public a sus roles.
revoke all on function public.guardar_producto(uuid, integer, jsonb),
  public.cambiar_estado_producto(uuid, integer, text)
  from public, anon, authenticated, service_role;
grant execute on function public.guardar_producto(uuid, integer, jsonb),
  public.cambiar_estado_producto(uuid, integer, text)
  to authenticated;
