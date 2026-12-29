-- Subcategorías: un solo nivel bajo las categorías principales.

alter table public.categories
  -- Null en una categoría principal.
  add column padre_id uuid,
  add column padre_es_principal boolean not null default true
    constraint categorias_padre_es_principal check (padre_es_principal),
  add column es_principal boolean generated always as (padre_id is null) stored,
  -- Destinos de las claves foráneas compuestas.
  add constraint categorias_id_es_principal unique (id, es_principal),
  add constraint categorias_id_padre unique (id, padre_id),
  -- La categoría superior debe ser a su vez principal: un solo nivel.
  add constraint categorias_un_nivel foreign key (padre_id, padre_es_principal)
    references public.categories (id, es_principal);

-- El slug pasa a ser único entre hermanas. Las principales comparten padre_id
-- null, así que entre ellas tampoco se repite.
alter table public.categories
  drop constraint categories_slug_key,
  add constraint categories_slug_key
    unique nulls not distinct (padre_id, slug);

-- Las claves compuestas se omiten cuando una de sus columnas es null, y eso
-- hace opcionales a la categoría de un borrador y a la subcategoría.
alter table public.products
  drop constraint products_category,
  add column subcategoria_id uuid,
  add column categoria_es_principal boolean not null default true
    constraint products_categoria_es_principal check (categoria_es_principal),
  add constraint products_categoria_principal
    foreign key (category_id, categoria_es_principal)
    references public.categories (id, es_principal),
  add constraint products_subcategoria
    foreign key (subcategoria_id, category_id)
    references public.categories (id, padre_id),
  add constraint products_subcategoria_con_categoria
    check (subcategoria_id is null or category_id is not null);

-- Las columnas nuevas no tienen permisos: se conceden solo las que usa la
-- lectura pública. Las políticas existentes no cambian.
grant select (padre_id, es_principal) on public.categories to anon;
grant select (subcategoria_id, categoria_es_principal) on public.products to anon;
