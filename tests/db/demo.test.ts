import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { createSupabaseCatalog } from "@/adapters/supabase/catalog";
import { createSupabaseClient } from "@/adapters/supabase/client";
import { UNREACHABLE_MESSAGE } from "../../scripts/catalog/env";
import { replaceCatalog } from "../../scripts/catalog/store";
import { connect, env, removeFixtures } from "./support";

// La carga y la eliminación de la demo, por sus comandos. Solo datos ficticios:
// el ejemplo versionado y archivos en carpetas temporales. Nunca se lee /demo/.
const sql = connect();
const catalog = createSupabaseCatalog(
  createSupabaseClient({
    url: env.supabaseUrl,
    publishableKey: env.publishableKey,
  }),
);
const options = { auth: { persistSession: false } };
const BUCKET = "imagenes-producto";
const visitorFiles = createClient(
  env.supabaseUrl,
  env.publishableKey,
  options,
).storage.from(BUCKET);
const adminFiles = createClient(
  env.supabaseUrl,
  env.secretKey,
  options,
).storage.from(BUCKET);

const EJEMPLO = "scripts/catalog/ejemplo-demo/catalogo.json";
// Los puertos cerrados representan un entorno detenido.
const DETENIDO = {
  SUPABASE_URL: "http://127.0.0.1:1",
  SUPABASE_DB_URL: "postgresql://postgres:postgres@127.0.0.1:1/postgres",
};

function comando(args: string[], variables: Record<string, string> = {}) {
  return spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/catalog/cli.ts", ...args],
    // Una variable ya definida prevalece sobre los archivos env.
    { env: { ...process.env, ...variables }, encoding: "utf8" },
  );
}

const cargar = (ruta: string) => comando(["demo:load", ruta]);
const eliminar = () => comando(["demo:remove"]);

/** Ejecuta un comando que debe terminar bien. */
function debeFuncionar(resultado: ReturnType<typeof comando>) {
  expect({ status: resultado.status, stderr: resultado.stderr }).toMatchObject({
    status: 0,
  });
  return resultado;
}

async function archivosGuardados(): Promise<string[]> {
  const rows = await sql`
    select name from storage.objects where bucket_id = ${BUCKET}
    order by name`;
  return rows.map((row) => row.name as string);
}

/** Todo lo guardado, filas y archivos, para probar que nada cambió. */
async function estado() {
  return {
    categories: [...(await sql`select * from public.categories order by id`)],
    products: [...(await sql`select * from public.products order by id`)],
    variants: [...(await sql`select * from public.variants order by id`)],
    marcas: [...(await sql`select * from public.marcas order by id`)],
    imagenes: [
      ...(await sql`select * from public.imagenes_producto order by id`),
    ],
    archivos: await archivosGuardados(),
  };
}

// Contenido distinto en cada llamada, así cada archivo tiene un nombre nuevo.
const png = () =>
  Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from(randomUUID()),
  ]);

function datos() {
  return {
    versionFormato: 1,
    stockProvisorio: 4,
    subcategorias: [
      {
        categoria: "indumentaria",
        slug: "test-fixture-compartida",
        nombre: "Test fixture compartida",
      },
    ],
    productos: [
      {
        slug: "demo-uno",
        nombre: "Demo uno",
        marca: "Test fixture marca",
        categoria: "accesorios",
        descripcion: "Primer producto inventado.",
        variantes: [{ valores: [] as string[], precioArs: 100 }],
        imagenes: [{ archivo: "uno.png" }],
      },
      {
        slug: "demo-dos",
        nombre: "Demo dos",
        marca: "Test fixture marca",
        categoria: "indumentaria",
        subcategoria: "test-fixture-compartida",
        descripcion: "Segundo producto inventado.",
        opciones: ["Color"],
        variantes: [
          { valores: ["Negro"], precioArs: 200 },
          { valores: ["Gris"], precioArs: 300 },
        ],
        imagenes: [{ archivo: "dos.png" }],
      },
    ],
  };
}

type Datos = ReturnType<typeof datos>;

let carpeta: string;

async function archivo(cambio: (contenido: Datos) => void = () => {}) {
  const contenido = datos();
  cambio(contenido);
  const ruta = join(carpeta, "catalogo.json");
  await writeFile(ruta, JSON.stringify(contenido));
  return ruta;
}

/** Deja el catálogo ficticio y quita los archivos demo de la prueba. */
async function restaurar() {
  await sql`delete from public.products where origin = 'demo'`;
  await removeFixtures(sql);
  await replaceCatalog(sql, sampleCatalog);
  const demo = (await archivosGuardados()).filter((n) => n.startsWith("demo/"));
  if (demo.length > 0) await adminFiles.remove(demo);
}

beforeEach(async () => {
  carpeta = await mkdtemp(join(tmpdir(), "movefit-carga-"));
  await mkdir(join(carpeta, "imagenes"));
  await writeFile(join(carpeta, "imagenes", "uno.png"), png());
  await writeFile(join(carpeta, "imagenes", "dos.png"), png());
});

afterEach(async () => {
  await restaurar();
  await rm(carpeta, { recursive: true, force: true });
});

afterAll(() => sql.end());

// Cada comando arranca un proceso.
describe("la carga de la demo", { timeout: 60_000 }, () => {
  it.each([
    ["la carga", ["demo:load", EJEMPLO]],
    ["la eliminación", ["demo:remove"]],
  ])(
    "rechaza en %s un destino que no es este equipo y no cambia nada",
    async (_case, args) => {
      const antes = await estado();

      const destinos: Record<string, string>[] = [
        { SUPABASE_URL: "http://demo.invalid" },
        { SUPABASE_DB_URL: "postgresql://u:p@demo.invalid:5432/postgres" },
      ];
      for (const variables of destinos) {
        const resultado = comando(args, variables);

        expect(resultado.status).toBe(1);
        expect(resultado.stderr).toContain("debe apuntar al equipo local");
      }
      expect(await estado()).toEqual(antes);
    },
  );

  it.each([
    ["la carga", ["demo:load", EJEMPLO]],
    ["la eliminación", ["demo:remove"]],
  ])(
    "falla en %s con el mensaje cuando el entorno está detenido",
    async (_case, args) => {
      const antes = await estado();

      const resultado = comando(args, DETENIDO);

      expect(resultado.status).toBe(1);
      expect(resultado.stderr.trim()).toBe(UNREACHABLE_MESSAGE);
      expect(await estado()).toEqual(antes);
    },
  );

  it("no cambia nada con un archivo no válido después de productos válidos", async () => {
    const ruta = await archivo((contenido) => {
      contenido.productos[1]!.variantes[1]!.precioArs = -1;
    });
    const antes = await estado();

    const resultado = cargar(ruta);

    expect(resultado.status).toBe(1);
    expect(resultado.stderr).toContain("productos[1].variantes[1].precioArs");
    expect(await estado()).toEqual(antes);
  });

  it("no cambia nada cuando falta una foto, y la nombra", async () => {
    const ruta = await archivo();
    await rm(join(carpeta, "imagenes", "dos.png"));
    const antes = await estado();

    const resultado = cargar(ruta);

    expect(resultado.status).toBe(1);
    expect(resultado.stderr).toContain("dos.png");
    expect(await estado()).toEqual(antes);
  });

  it("nombra el archivo que no existe y no cambia nada", async () => {
    const antes = await estado();

    const resultado = cargar(join(carpeta, "ausente.json"));

    expect(resultado.status).toBe(1);
    expect(resultado.stderr).toContain("ausente.json");
    expect(await estado()).toEqual(antes);
  });

  it("carga el ejemplo, que se puede recorrer como visitante", async () => {
    debeFuncionar(cargar(EJEMPLO));

    const products = await catalog.listProducts();
    expect(products.map((p) => p.slug)).toEqual([
      "remera-ejemplo",
      "botella-ejemplo",
    ]);
    const [remera, botella] = products;
    expect(remera).toMatchObject({
      marca: "Marca Ejemplo",
      subcategoria: { slug: "mujer", name: "Mujer" },
      optionNames: ["Color"],
    });
    expect(remera!.variants.map((v) => [v.price, v.availability])).toEqual([
      [1000000, "available"],
      [1050000, "available"],
    ]);
    // Sin opciones en el archivo, ninguna se inventa.
    expect(botella).toMatchObject({ optionNames: [], imagenes: [] });
    const foto = await visitorFiles.download(remera!.imagenes[0]!.ruta);
    expect(foto.error).toBeNull();
  });
});

/** Ids, valores y orden de lo guardado; los ids de imagen no son públicos. */
async function resumen() {
  return {
    products: [
      ...(await sql`
        select p.id, p.slug, p.name, p.position, p.origin, m.nombre as marca,
          s.slug as subcategoria
        from public.products p
        left join public.marcas m on m.id = p.marca_id
        left join public.categories s on s.id = p.subcategoria_id
        order by p.position, p.id`),
    ],
    variants: [
      ...(await sql`
        select id, product_id, option_values, price_centavos, stock, position
        from public.variants order by product_id, position`),
    ],
    imagenes: [
      ...(await sql`
        select producto_id, ruta, texto_alternativo, posicion
        from public.imagenes_producto order by producto_id, posicion`),
    ],
    marcas: [
      ...(await sql`
        select nombre, origen from public.marcas order by nombre`),
    ],
    subcategorias: [
      ...(await sql`
        select slug, name, position, origin from public.categories
        where padre_id is not null order by slug`),
    ],
    archivos: await archivosGuardados(),
  };
}

const fotosDemo = async () =>
  (await archivosGuardados()).filter((nombre) => nombre.startsWith("demo/"));

describe("la carga repetida", { timeout: 60_000 }, () => {
  it("da los mismos ids, valores y orden, sin duplicados", async () => {
    const ruta = await archivo();
    debeFuncionar(cargar(ruta));
    const primera = await resumen();

    debeFuncionar(cargar(ruta));

    expect(primera.products).toHaveLength(2);
    expect(primera.variants).toHaveLength(3);
    expect(primera.marcas).toHaveLength(1);
    expect(await resumen()).toEqual(primera);
  });

  it("deja solo lo que el archivo editado todavía tiene", async () => {
    debeFuncionar(cargar(await archivo()));
    expect(await fotosDemo()).toHaveLength(2);

    debeFuncionar(
      cargar(
        await archivo((contenido) => {
          contenido.productos.pop();
          contenido.subcategorias = [];
        }),
      ),
    );

    const despues = await resumen();
    expect(despues.products.map((p) => p.slug)).toEqual(["demo-uno"]);
    expect(despues.subcategorias).toEqual([]);
    expect(despues.variants).toHaveLength(1);
    // El archivo de la foto que ya no usa nadie se borra.
    expect(await fotosDemo()).toEqual(despues.imagenes.map((i) => i.ruta));
  });

  it("reemplaza los productos, marcas y subcategorías de muestra", async () => {
    debeFuncionar(cargar(await archivo()));

    const despues = await resumen();
    expect(despues.products.map((p) => p.origin)).toEqual(["demo", "demo"]);
    expect(despues.marcas).toEqual([
      { nombre: "Test fixture marca", origen: "demo" },
    ]);
    expect(despues.subcategorias.map((s) => s.slug)).toEqual([
      "test-fixture-compartida",
    ]);
  });

  it("hace que db:seed se niegue mientras exista la demo", async () => {
    debeFuncionar(cargar(await archivo()));
    const antes = await estado();

    const resultado = comando(["seed"]);

    expect(resultado.status).toBe(1);
    expect(resultado.stderr).toContain("demo:remove");
    expect(await estado()).toEqual(antes);
  });

  // Guarda: ningún comando de preparación lee un archivo demo.
  it("no carga datos demo al preparar el catálogo", async () => {
    debeFuncionar(comando(["seed"]));

    const [demo] = await sql`
      select count(*)::int as n from public.products where origin = 'demo'`;
    expect(demo?.n).toBe(0);
  });
});

/** Un producto de la tienda que usa una marca y una subcategoría guardadas. */
async function productoDeTienda(marca: string, slug = "test-fixture-tienda") {
  const [product] = await sql`
    insert into public.products
      (slug, name, description, category_id, subcategoria_id, marca_id, status)
    select ${slug}, 'Test fixture tienda', 'A fictional product.', s.padre_id,
      s.id, m.id, 'published'
    from public.categories s, public.marcas m
    where s.slug = 'test-fixture-compartida' and m.nombre = ${marca}
    returning id`;
  await sql`
    insert into public.variants (product_id, price_centavos, stock)
    values (${product!.id}, 100, 1)`;
}

/** La marca y la subcategoría compartidas, y todo lo de la tienda. */
async function compartidos() {
  return {
    marcas: [
      ...(await sql`
        select * from public.marcas where lower(nombre) = 'test fixture marca'`),
    ],
    subcategorias: [
      ...(await sql`
        select * from public.categories
        where slug = 'test-fixture-compartida'`),
    ],
    products: [
      ...(await sql`
        select * from public.products where origin = 'store' order by id`),
    ],
    variants: [
      ...(await sql`
        select v.* from public.variants v
        join public.products p on p.id = v.product_id
        where p.origin = 'store' order by v.id`),
    ],
  };
}

describe("la demo junto a datos de la tienda", { timeout: 60_000 }, () => {
  it("no modifica la marca ni la subcategoría de la tienda, y avisa", async () => {
    await sql`
      insert into public.marcas (nombre) values ('TEST FIXTURE MARCA')`;
    await sql`
      insert into public.categories (slug, name, position, padre_id)
      select 'test-fixture-compartida', 'Test fixture original', 9, id
      from public.categories where slug = 'indumentaria' and padre_id is null`;
    await productoDeTienda("TEST FIXTURE MARCA");
    const antes = await compartidos();
    const ruta = await archivo();

    const primera = debeFuncionar(cargar(ruta));
    const cargados = await compartidos();
    debeFuncionar(eliminar());
    const eliminados = await compartidos();
    debeFuncionar(cargar(ruta));

    expect(cargados).toEqual(antes);
    expect(eliminados).toEqual(antes);
    expect(await compartidos()).toEqual(antes);
    expect(primera.stderr).toContain(
      'Se conservó la marca guardada "TEST FIXTURE MARCA"',
    );
    expect(primera.stderr).toContain(
      "Se conservó la subcategoría guardada indumentaria/test-fixture-compartida",
    );
    expect(primera.stderr).toContain("productos de la tienda");
    // Se reutilizan: ningún duplicado.
    expect((await resumen()).marcas).toHaveLength(1);
    expect((await resumen()).subcategorias).toHaveLength(1);
  });

  it("conserva la marca y la subcategoría demo que usa un producto de la tienda", async () => {
    debeFuncionar(cargar(await archivo()));
    await productoDeTienda("Test fixture marca");
    const antes = await compartidos();

    debeFuncionar(eliminar());

    expect(antes.marcas).toMatchObject([{ origen: "demo" }]);
    expect(antes.subcategorias).toMatchObject([{ origin: "demo" }]);
    expect(await compartidos()).toEqual(antes);
  });

  it("no avisa nada cuando no hay nada que conservar", async () => {
    const resultado = debeFuncionar(cargar(await archivo()));

    expect(resultado.stderr).toBe("");
  });

  it("rechaza el slug de un producto de la tienda y no sube nada", async () => {
    await sql`delete from public.products where slug = 'remera'`;
    await sql`
      insert into public.products (name, slug)
      values ('Test fixture tienda', 'demo-dos')`;
    const antes = await estado();

    const resultado = cargar(await archivo());

    expect(resultado.status).toBe(1);
    expect(resultado.stderr).toMatch(/demo-dos.*No se modificó nada/);
    expect(await estado()).toEqual(antes);
  });

  // La restricción temporal hace fallar la escritura después de subir las fotos.
  it("quita las fotos nuevas y no cambia nada si falla la escritura", async () => {
    const antes = await estado();
    await sql`
      alter table public.products add constraint test_fixture_falla
      check (slug <> 'demo-dos') not valid`;
    try {
      const resultado = cargar(await archivo());

      expect(resultado.status).toBe(1);
      expect(resultado.stderr).toContain("test_fixture_falla");
      expect(await estado()).toEqual(antes);
    } finally {
      await sql`
        alter table public.products drop constraint test_fixture_falla`;
    }
  });
});

describe("la eliminación de la demo", { timeout: 60_000 }, () => {
  it("quita solo lo demo, con sus archivos, y conserva los archivos locales", async () => {
    await sql`
      insert into public.products (name, origin)
      values ('Test fixture tienda', 'store')`;
    const sinDemo = await resumen();
    const ruta = await archivo();
    // Una carga quita los datos de muestra; la eliminación no los devuelve.
    debeFuncionar(cargar(ruta));

    debeFuncionar(eliminar());

    const despues = await resumen();
    expect(despues.products).toEqual(
      sinDemo.products.filter((p) => p.origin === "store"),
    );
    expect(despues.variants).toEqual([]);
    expect(despues.imagenes).toEqual([]);
    expect(despues.marcas).toEqual([]);
    expect(despues.subcategorias).toEqual([]);
    expect(await fotosDemo()).toEqual([]);
    expect(await readdir(join(carpeta, "imagenes"))).toEqual([
      "dos.png",
      "uno.png",
    ]);
    expect(await readFile(ruta, "utf8")).toContain("demo-uno");
  });

  // Guarda: el borrado de archivos nunca sale de la carpeta demo/.
  it("no borra archivos de otras carpetas aunque nadie los use", async () => {
    const ajeno = `store/test-fixture-${randomUUID()}.png`;
    const { error } = await adminFiles.upload(ajeno, png(), {
      contentType: "image/png",
    });
    expect(error).toBeNull();
    try {
      debeFuncionar(cargar(await archivo()));
      debeFuncionar(eliminar());

      expect(await archivosGuardados()).toContain(ajeno);
    } finally {
      await adminFiles.remove([ajeno]);
    }
  });

  it("tiene éxito sin cambiar nada cuando no hay datos demo", async () => {
    const antes = await estado();

    debeFuncionar(eliminar());

    expect(await estado()).toEqual(antes);
  });
});
