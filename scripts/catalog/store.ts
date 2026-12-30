// El único que escribe en el catálogo local. Cada cambio es una transacción
// sobre una conexión directa.

import postgres from "postgres";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type {
  CatalogSeed,
  DataOrigin,
  ProductRecord,
} from "@/domain/catalog/record";
import { idDeProducto } from "./archivo-demo";

export type Sql = postgres.Sql;
export type Queryable = postgres.Sql | postgres.TransactionSql;

/** Toda base de datos las tiene; su lugar en la lista es su posición. */
const TOP_CATEGORIES = sampleCatalog.categories.map((category, position) => ({
  ...category,
  position,
}));

export function connect(databaseUrl: string): Sql {
  return postgres(databaseUrl, { max: 1, onnotice: () => {} });
}

/**
 * Hasta cinco nombres de datos ingresados a mano. Las categorías principales se
 * ignoran salvo que se hayan modificado a mano. Una subcategoría o una marca
 * cuentan aunque ningún producto las use.
 */
export async function handEnteredNames(sql: Queryable): Promise<string[]> {
  const products = await sql`
    select name from public.products where origin = 'store'
    order by name limit 5`;
  // to_jsonb no exige la columna: el reinicio también lee bases anteriores a
  // la migración de subcategorías.
  const categories = await sql`
    select slug, name, position, to_jsonb(c) ->> 'padre_id' as padre_id
    from public.categories c where origin = 'store'
    order by name`;
  const changed = categories.filter(
    (row) =>
      !TOP_CATEGORIES.some(
        (top) =>
          row.padre_id === null &&
          top.slug === row.slug &&
          top.name === row.name &&
          top.position === row.position,
      ),
  );
  return [...products, ...changed, ...(await marcasIngresadasAMano(sql))]
    .map((row) => row.name as string)
    .slice(0, 5);
}

// El reinicio también lee bases anteriores a la migración de marcas.
async function marcasIngresadasAMano(sql: Queryable) {
  const [marcas] = await sql`
    select to_regclass('public.marcas') is null as missing`;
  if (marcas?.missing) return [];
  return sql`
    select nombre as name from public.marcas where origen = 'store'
    order by nombre limit 5`;
}

/** Lanza un error si el catálogo tiene datos que las pruebas no deben borrar. */
export async function assertOnlyDisposableData(sql: Queryable): Promise<void> {
  const names = await handEnteredNames(sql);
  if (names.length > 0) {
    throw new Error(
      `Se encontraron datos ingresados a mano: ${names.join(", ")}. ` +
        "Consérvelos y no ejecute las pruebas en esta base de datos.",
    );
  }

  const [demo] = await sql`
    select 1 from public.products where origin = 'demo' limit 1`;
  if (demo) {
    throw new Error(
      "Se encontraron productos demo. Ejecute npm run demo:remove, luego las " +
        "pruebas y después npm run demo:load.",
    );
  }
}

/**
 * Agrega el seed. Una categoría o subcategoría ya guardada, identificada por su
 * categoría superior y su slug, se deja como está.
 */
async function insertSeed(
  sql: postgres.TransactionSql,
  seed: CatalogSeed,
): Promise<void> {
  for (const [position, category] of seed.categories.entries()) {
    const { slug, name, subcategorias } = category;
    const isTop = TOP_CATEGORIES.some((top) => top.slug === slug);
    await sql`
      insert into public.categories (slug, name, position, origin)
      values (${slug}, ${name}, ${position}, ${isTop ? "store" : seed.origin})
      on conflict (padre_id, slug) do nothing`;
    for (const [childPosition, child] of subcategorias.entries()) {
      await sql`
        insert into public.categories (slug, name, position, origin, padre_id)
        select ${child.slug}, ${child.name}, ${childPosition}, ${seed.origin}, id
        from public.categories where slug = ${slug} and padre_id is null
        on conflict (padre_id, slug) do nothing`;
    }
  }
  for (const [position, product] of seed.products.entries()) {
    await insertProduct(sql, product, position, seed.origin);
  }
}

async function insertProduct(
  sql: postgres.TransactionSql,
  product: ProductRecord,
  position: number,
  origin: CatalogSeed["origin"],
): Promise<void> {
  const marcaId = await buscarOAgregarMarca(sql, product.marca, origin);
  const subcategoriaId = await buscarSubcategoria(sql, product);
  // Con un id derivado, recargar el mismo archivo demo no cambia nada.
  const id = origin === "demo" ? idDeProducto(product.slug) : null;
  const [row] = await sql`
    insert into public.products
      (id, slug, name, description, category_id, subcategoria_id, marca_id,
       status, option_names, position, origin)
    values (
      coalesce(${id}::uuid, gen_random_uuid()), ${product.slug}, ${product.name}, ${product.description},
      (select id from public.categories
       where slug = ${product.categorySlug} and padre_id is null),
      ${subcategoriaId}, ${marcaId}, ${product.status},
      ${[...product.optionNames]}, ${position}, ${origin})
    returning id`;
  // Solo los registros: los archivos se suben aparte.
  for (const [posicion, imagen] of product.imagenes.entries()) {
    await sql`
      insert into public.imagenes_producto
        (producto_id, ruta, texto_alternativo, posicion)
      values (${row!.id}, ${imagen.ruta}, ${imagen.textoAlternativo},
        ${posicion})`;
  }
  for (const [variantPosition, variant] of product.variants.entries()) {
    await sql`
      insert into public.variants
        (id, product_id, option_values, price_centavos, stock, is_active,
         position)
      values (
        ${variant.id}, ${row!.id}, ${[...variant.optionValues]},
        ${String(variant.priceCentavos)}::numeric, ${variant.stock},
        ${variant.isActive}, ${variantPosition})`;
  }
}

/** Falla en vez de guardar el producto sin la subcategoría que pide. */
async function buscarSubcategoria(
  sql: postgres.TransactionSql,
  { slug, categorySlug, slugSubcategoria }: ProductRecord,
): Promise<string | null> {
  if (slugSubcategoria === null) return null;
  const [row] = await sql`
    select s.id from public.categories s
    join public.categories c on c.id = s.padre_id
    where c.slug = ${categorySlug} and s.slug = ${slugSubcategoria}`;
  if (!row) {
    throw new Error(
      `El producto "${slug}" necesita una subcategoría que no existe: ` +
        `${categorySlug}/${slugSubcategoria}.`,
    );
  }
  return row.id as string;
}

/**
 * Reutiliza la marca guardada con el mismo nombre, sin distinguir mayúsculas y
 * sin modificarla.
 */
async function buscarOAgregarMarca(
  sql: postgres.TransactionSql,
  nombre: string | null,
  origen: CatalogSeed["origin"],
): Promise<string | null> {
  if (nombre === null) return null;
  await sql`
    insert into public.marcas (nombre, origen) values (${nombre}, ${origen})
    on conflict (lower(nombre)) do nothing`;
  const [row] = await sql`
    select id from public.marcas where lower(nombre) = lower(${nombre})`;
  return row!.id as string;
}

/**
 * Deja en la base de datos solo el seed, para las pruebas. Se niega, en la misma
 * transacción, antes de borrar datos que no sean descartables.
 */
export async function replaceCatalog(
  sql: Sql,
  seed: CatalogSeed,
): Promise<void> {
  const kept = seed.categories.map((category) => category.slug);
  await sql.begin(async (tx) => {
    await assertOnlyDisposableData(tx);
    await tx`delete from public.products where origin <> 'store'`;
    // La guarda ya descartó que haya subcategorías store.
    await tx`
      delete from public.categories
      where padre_id is not null or slug <> all(${kept})`;
    await tx`delete from public.marcas where origen <> 'store'`;
    await insertSeed(tx, seed);
  });
}

/**
 * Borra los productos de esos orígenes y sus marcas y subcategorías que no use
 * ningún otro producto.
 */
async function borrarPorOrigen(
  sql: postgres.TransactionSql,
  origenes: DataOrigin[],
): Promise<void> {
  await sql`delete from public.products where origin = any(${origenes})`;
  await sql`
    delete from public.categories c
    where c.origin = any(${origenes}) and c.padre_id is not null
      and not exists
        (select 1 from public.products p where p.subcategoria_id = c.id)`;
  await sql`
    delete from public.marcas m
    where m.origen = any(${origenes})
      and not exists
        (select 1 from public.products p where p.marca_id = m.id)`;
}

/**
 * Reemplaza los datos de muestra por el seed y agrega las categorías,
 * subcategorías y marcas faltantes.
 * Las filas que no son de muestra nunca se borran ni se modifican. Se niega
 * mientras haya productos demo, para no mezclarlos.
 */
export async function seedCatalog(sql: Sql, seed: CatalogSeed): Promise<void> {
  const slugs = seed.products.map((product) => product.slug);
  const kept = seed.categories.map((category) => category.slug);
  await sql.begin(async (tx) => {
    const [demo] = await tx`
      select 1 from public.products where origin = 'demo' limit 1`;
    if (demo) {
      throw new Error(
        "Hay productos demo cargados. Ejecute npm run demo:remove y luego " +
          "npm run db:seed. No se modificó nada.",
      );
    }
    const taken = await tx`
      select slug from public.products
      where origin <> 'sample' and slug = any(${slugs})
      order by slug`;
    if (taken.length > 0) {
      throw new Error(
        "El catálogo de muestra necesita slugs que usan otros productos: " +
          `${taken.map((row) => row.slug).join(", ")}. No se modificó nada.`,
      );
    }
    await borrarPorOrigen(tx, ["sample"]);
    // Restos de una ejecución de pruebas interrumpida.
    await tx`
      delete from public.categories c
      where c.origin = 'sample' and c.padre_id is null and c.slug <> all(${kept})
        and not exists
          (select 1 from public.products p where p.category_id = c.id)
        and not exists
          (select 1 from public.categories h where h.padre_id = c.id)`;
    await insertSeed(tx, seed);
  });
}

/** La carga nunca reemplaza un producto de la tienda con el mismo slug. */
export async function assertSlugsLibresDeTienda(
  sql: Queryable,
  seed: CatalogSeed,
): Promise<void> {
  const slugs = seed.products.map((product) => product.slug);
  const usados = await sql`
    select slug from public.products
    where origin = 'store' and slug = any(${slugs})
    order by slug`;
  if (usados.length > 0) {
    throw new Error(
      "El archivo demo usa slugs de productos de la tienda: " +
        `${usados.map((row) => row.slug).join(", ")}. No se modificó nada.`,
    );
  }
}

/**
 * Lo que la carga va a reutilizar tal como está guardado, aunque el archivo diga
 * otra cosa, y lo que se verá junto a la demo.
 */
async function advertenciasDeCarga(
  sql: postgres.TransactionSql,
  seed: CatalogSeed,
): Promise<string[]> {
  const avisos: string[] = [];
  const marcas = new Set(seed.products.flatMap((p) => p.marca ?? []));
  for (const marca of marcas) {
    const [row] = await sql`
      select nombre from public.marcas where lower(nombre) = lower(${marca})`;
    if (row && row.nombre !== marca) {
      avisos.push(
        `Se conservó la marca guardada "${row.nombre}" en vez de "${marca}".`,
      );
    }
  }
  for (const { slug, subcategorias } of seed.categories) {
    for (const [position, child] of subcategorias.entries()) {
      const [row] = await sql`
        select s.name, s.position from public.categories s
        join public.categories c on c.id = s.padre_id
        where c.slug = ${slug} and s.slug = ${child.slug}`;
      if (row && (row.name !== child.name || row.position !== position)) {
        avisos.push(
          `Se conservó la subcategoría guardada ${slug}/${child.slug} ` +
            `("${row.name}", posición ${row.position}).`,
        );
      }
    }
  }
  const [tienda] = await sql`
    select 1 from public.products where origin = 'store' limit 1`;
  if (tienda) {
    avisos.push("Hay productos de la tienda: se verán junto a la demo.");
  }
  return avisos;
}

/**
 * Reemplaza los datos de muestra y los demo anteriores por los de la demo.
 * Devuelve las advertencias para quien la carga.
 */
export async function loadDemo(sql: Sql, seed: CatalogSeed): Promise<string[]> {
  return sql.begin(async (tx) => {
    await borrarPorOrigen(tx, ["sample", "demo"]);
    const avisos = await advertenciasDeCarga(tx, seed);
    await insertSeed(tx, seed);
    return avisos;
  });
}

export async function removeDemo(sql: Sql): Promise<void> {
  await sql.begin((tx) => borrarPorOrigen(tx, ["demo"]));
}
