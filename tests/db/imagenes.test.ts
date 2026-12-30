import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { replaceCatalog } from "../../scripts/catalog/store";
import { connect, env, removeFixtures } from "./support";

// Archivos de imagen en Storage. Todo lo que hace un visitante usa la clave
// publicable; la clave secreta solo prepara archivos y prueba que existen.
const sql = connect();
const options = { auth: { persistSession: false } };
const visitor = createClient(env.supabaseUrl, env.publishableKey, options);
const admin = createClient(env.supabaseUrl, env.secretKey, options);

const BUCKET = "imagenes-producto";
const MAX_BYTES = 5 * 1024 * 1024;
const visitorFiles = visitor.storage.from(BUCKET);
const adminFiles = admin.storage.from(BUCKET);

/** Contenido distinto en cada ejecución, así los nombres no chocan. */
function fixtureFile(extension = "png") {
  const content = Buffer.from(`Test fixture ${randomUUID()}`);
  const hash = createHash("sha256").update(content).digest("hex");
  return { ruta: `sample/${hash}.${extension}`, content };
}

const files = {
  visible: fixtureFile(),
  draft: fixtureFile(),
  archived: fixtureFile(),
  allInactive: fixtureFile(),
  unreferenced: fixtureFile(),
};
type FileKey = keyof typeof files;
const HIDDEN = ["draft", "archived", "allInactive", "unreferenced"] as const;

const uploaded: string[] = [];

async function upload(ruta: string, content: Buffer, contentType: string) {
  const answer = await adminFiles.upload(ruta, content, { contentType });
  if (!answer.error) uploaded.push(ruta);
  return answer;
}

async function addProduct(
  key: string,
  status: string,
  ruta: string,
  isActive = true,
) {
  const [product] = await sql`
    insert into public.products (slug, name, description, category_id, status)
    select ${`test-fixture-img-${key}`}, ${`Test fixture ${key}`},
      'A fictional product.', id, ${status}
    from public.categories where slug = 'accesorios' and padre_id is null
    returning id`;
  await sql`
    insert into public.variants (product_id, price_centavos, is_active)
    values (${product!.id}, 100, ${isActive})`;
  await sql`
    insert into public.imagenes_producto (producto_id, ruta)
    values (${product!.id}, ${ruta})`;
}

/** Los bytes guardados, leídos con la clave secreta. */
async function storedBytes(ruta: string): Promise<Buffer | null> {
  const { data } = await adminFiles.download(ruta);
  return data && Buffer.from(await data.arrayBuffer());
}

beforeAll(async () => {
  await removeFixtures(sql);
  for (const { ruta, content } of Object.values(files)) {
    const { error } = await upload(ruta, content, "image/png");
    if (error) throw error;
  }
  await addProduct("visible", "published", files.visible.ruta);
  await addProduct("draft", "draft", files.draft.ruta);
  await addProduct("archived", "archived", files.archived.ruta);
  await addProduct("inactive", "published", files.allInactive.ruta, false);
});

afterAll(async () => {
  await removeFixtures(sql);
  if (uploaded.length > 0) await adminFiles.remove(uploaded);
  await sql.end();
});

describe("el bucket de imágenes", () => {
  it("es privado, de hasta 5 MB y solo de JPEG, PNG y WebP", async () => {
    const [bucket] = await sql`
      select public, file_size_limit::int as limite, allowed_mime_types as tipos
      from storage.buckets where id = ${BUCKET}`;

    expect({ ...bucket, tipos: [...(bucket?.tipos ?? [])].sort() }).toEqual({
      public: false,
      limite: MAX_BYTES,
      tipos: ["image/jpeg", "image/png", "image/webp"],
    });
  });

  it.each([
    ["jpg", "image/jpeg"],
    ["webp", "image/webp"],
  ])("acepta un archivo %s", async (extension, contentType) => {
    const { ruta, content } = fixtureFile(extension);

    const { error } = await upload(ruta, content, contentType);

    expect(error).toBeNull();
  });

  it.each([
    ["SVG", "image/svg+xml", 10, "415"],
    ["GIF", "image/gif", 10, "415"],
    ["de más de 5 MB", "image/png", MAX_BYTES + 1, "413"],
  ])("rechaza un archivo %s", async (_case, contentType, size, status) => {
    const { error } = await upload(
      fixtureFile().ruta,
      Buffer.alloc(size),
      contentType,
    );

    expect(error).toMatchObject({ statusCode: status });
  });
});

describe("la lectura de archivos", () => {
  it("permite descargar la imagen de un producto visible", async () => {
    const { data, error } = await visitorFiles.download(files.visible.ruta);

    expect(error).toBeNull();
    expect(data?.type).toBe("image/png");
    expect(Buffer.from(await data!.arrayBuffer())).toEqual(
      files.visible.content,
    );
  });

  it.each(HIDDEN)("no permite descargar el archivo %s", async (key: FileKey) => {
    expect(await storedBytes(files[key].ruta)).toEqual(files[key].content);

    const { data, error } = await visitorFiles.download(files[key].ruta);

    expect(data).toBeNull();
    expect(error).toMatchObject({
      statusCode: "404",
      message: "Object not found",
    });
  });

  it("lista solo la imagen visible", async () => {
    const { data, error } = await visitorFiles.list("sample", { limit: 1000 });
    const ours = new Set(Object.values(files).map(({ ruta }) => ruta));

    expect(error).toBeNull();
    expect(
      data?.map(({ name }) => `sample/${name}`).filter((r) => ours.has(r)),
    ).toEqual([files.visible.ruta]);
  });

  it("permite firmar una URL solo para la imagen visible", async () => {
    const visible = await visitorFiles.createSignedUrl(files.visible.ruta, 60);
    expect(visible.error).toBeNull();

    for (const key of HIDDEN) {
      const answer = await visitorFiles.createSignedUrl(files[key].ruta, 60);
      expect(answer.data).toBeNull();
      expect(answer.error).toMatchObject({ statusCode: "404" });
    }
  });

  it("no sirve ninguna imagen por una URL pública", async () => {
    const { data } = visitorFiles.getPublicUrl(files.visible.ruta);

    const response = await fetch(data.publicUrl);

    expect(response.status).toBe(400);
  });
});

describe("escrituras de archivos", () => {
  const other = Buffer.from("Test fixture other content");

  it("no permite subir un archivo", async () => {
    const { ruta, content } = fixtureFile();

    const { error } = await visitorFiles.upload(ruta, content, {
      contentType: "image/png",
    });
    if (!error) uploaded.push(ruta);

    expect(error).toMatchObject({ statusCode: "403" });
    expect(await storedBytes(ruta)).toBeNull();
  });

  it.each(["update", "upload"] as const)(
    "no permite reemplazar un archivo con %s",
    async (method) => {
      const { error } = await visitorFiles[method](files.visible.ruta, other, {
        contentType: "image/png",
        upsert: true,
      });

      expect(error).toMatchObject({ statusCode: "403" });
      expect(await storedBytes(files.visible.ruta)).toEqual(
        files.visible.content,
      );
    },
  );

  it("no permite mover ni borrar un archivo", async () => {
    const target = fixtureFile().ruta;

    const moved = await visitorFiles.move(files.visible.ruta, target);
    if (!moved.error) uploaded.push(target);
    const removed = await visitorFiles.remove([files.visible.ruta]);

    expect(moved.error).not.toBeNull();
    // Sin permiso de borrado, Storage responde que no borró nada.
    expect(removed.data ?? []).toEqual([]);
    expect(await storedBytes(files.visible.ruta)).toEqual(
      files.visible.content,
    );
  });
});

// Los archivos versionados del catálogo ficticio. Va al final porque vuelve a
// dejar el catálogo vacío, como lo encuentran las demás pruebas.
describe("las imágenes de muestra", () => {
  const folder = join("scripts", "catalog", "imagenes-muestra");
  const sha256 = (content: Buffer) =>
    createHash("sha256").update(content).digest("hex");
  const referenced = sampleCatalog.products.flatMap((product) =>
    product.imagenes.map((imagen) => imagen.ruta),
  );

  function seed() {
    return spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/catalog/cli.ts", "seed"],
      { encoding: "utf8" },
    );
  }

  afterAll(async () => {
    await removeFixtures(sql);
    await replaceCatalog(sql, { ...sampleCatalog, products: [] });
  });

  it("tienen como nombre el SHA-256 de su contenido", () => {
    const names = readdirSync(folder);

    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      expect(name).toBe(`${sha256(readFileSync(join(folder, name)))}.png`);
    }
  });

  it("son exactamente las que indica el catálogo de muestra", () => {
    expect([...referenced].sort()).toEqual(
      readdirSync(folder)
        .map((name) => `sample/${name}`)
        .sort(),
    );
  });

  it("las sube db:seed, también cuando ya están guardadas", async () => {
    expect(referenced.length).toBeGreaterThan(0);
    await adminFiles.remove(referenced);
    for (const ruta of referenced) expect(await storedBytes(ruta)).toBeNull();

    for (const run of [seed(), seed()]) {
      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    }

    for (const ruta of referenced) {
      expect(await storedBytes(ruta)).toEqual(
        readFileSync(join(folder, ruta.replace("sample/", ""))),
      );
    }
  });
});
