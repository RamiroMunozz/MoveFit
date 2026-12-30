import { createHash, randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { loadLocalEnv } from "../../scripts/catalog/env";
import { connect, replaceCatalog, type Sql } from "../../scripts/catalog/store";

// Imágenes ficticias que guarda la propia prueba. El contenido cambia en cada
// ejecución, así el optimizador no puede responder desde una caché anterior.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

function fixtureImage() {
  // Los bytes después del final del PNG no alteran la imagen.
  const content = Buffer.concat([PNG, randomBytes(8)]);
  const hash = createHash("sha256").update(content).digest("hex");
  return { ruta: `sample/${hash}.png`, content };
}

const visible = fixtureImage();
const hidden = fixtureImage();
const missing = fixtureImage();

const optimized = (ruta: string) =>
  `/_next/image?url=${encodeURIComponent(`/imagenes/${ruta}`)}&w=640&q=75`;

let sql: Sql;
let storage: ReturnType<SupabaseClient["storage"]["from"]>;

test.beforeAll(async () => {
  const env = loadLocalEnv();
  sql = connect(env.databaseUrl);
  storage = createClient(env.supabaseUrl, env.secretKey, {
    auth: { persistSession: false },
  }).storage.from("imagenes-producto");

  for (const { ruta, content } of [visible, hidden]) {
    const { error } = await storage.upload(ruta, content, {
      contentType: "image/png",
    });
    if (error) throw error;
  }
  // mochila es el borrador del catálogo ficticio. missing no tiene archivo.
  for (const [slug, { ruta }] of [
    ["botella", visible],
    ["botella", missing],
    ["mochila", hidden],
  ] as const) {
    await sql`
      insert into public.imagenes_producto (producto_id, ruta)
      select id, ${ruta} from public.products where slug = ${slug}`;
  }
});

test.afterAll(async () => {
  await storage.remove([visible.ruta, hidden.ruta]);
  await replaceCatalog(sql, sampleCatalog);
  await sql.end();
});

test("sirve la imagen de un producto visible", async ({ request }) => {
  const response = await request.get(`/imagenes/${visible.ruta}`);

  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "content-type": "image/png",
    "x-content-type-options": "nosniff",
    "cache-control": "public, max-age=3600",
  });
  expect(await response.body()).toEqual(visible.content);
});

test("el optimizador de Next.js lee la imagen", async ({ request }) => {
  const response = await request.get(optimized(visible.ruta));

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^image\//);
});

test("responde 404 para la imagen de un borrador", async ({ request }) => {
  // El archivo existe: lo que lo oculta es la seguridad por filas.
  const stored = await storage.download(hidden.ruta);
  expect(stored.error).toBeNull();

  expect((await request.get(`/imagenes/${hidden.ruta}`)).status()).toBe(404);
  expect((await request.get(optimized(hidden.ruta))).status()).toBe(404);
});

test("responde 404 cuando falta el archivo", async ({ request }) => {
  const response = await request.get(`/imagenes/${missing.ruta}`);

  expect(response.status()).toBe(404);
});

for (const [name, ruta] of [
  ["otro origen", `panel/${"a".repeat(64)}.png`],
  ["un nombre que no es un hash", "sample/foto.png"],
  ["una extensión no permitida", `sample/${"a".repeat(64)}.svg`],
  ["un segmento de más", `${visible.ruta}/x`],
  ["una barra codificada", `sample%2F..%2F${visible.ruta.slice(7)}`],
]) {
  test(`responde 404 ante ${name}`, async ({ request }) => {
    expect((await request.get(`/imagenes/${ruta}`)).status()).toBe(404);
  });
}

// Los servidores de falla de playwright.config.ts.
for (const [name, origin] of [
  ["Storage es inalcanzable", "http://127.0.0.1:3101"],
  ["falta la configuración", "http://127.0.0.1:3102"],
]) {
  test(`responde 500, sin detalles, cuando ${name}`, async ({ request }) => {
    const response = await request.get(`${origin}/imagenes/${visible.ruta}`);

    expect(response.status()).toBe(500);
    expect(await response.text()).not.toMatch(/SUPABASE|fetch failed/);
  });
}
