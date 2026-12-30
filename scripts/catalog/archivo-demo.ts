// El formato del archivo demo (versión 1) y su validación completa. Solo lee: no
// toca la base de datos ni Storage.

import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { z } from "zod";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { OptionValues } from "@/domain/catalog/product";
import {
  publishProduct,
  type CatalogSeed,
  type ProductRecord,
} from "@/domain/catalog/record";

/**
 * Términos que ninguna descripción puede usar: afirman algo sobre salud o
 * rendimiento. Se buscan en minúsculas y sin acentos. Atrapan descuidos; no
 * reemplazan la revisión manual.
 */
const AFIRMACIONES_PROHIBIDAS: readonly RegExp[] = [
  /\bsalud(able)?s?\b/,
  /\brendimiento\b/,
  /\badelgaz/,
  /\bquema\w*( de)? grasas?\b/,
  /\b(bajar|baja|perder|pierde|perdida|reducir|reduce)( de)? peso\b/,
  /\bmasa muscular\b/,
  /\brecuperacion muscular\b/,
  /\b(cura|curan|curativ[oa]s?)\b/,
  /\b(previene|previenen|prevencion)\b/,
  /\benfermedad/,
  /\binmun/,
  /\bmetabolismo\b/,
];

const TAMANO_MAXIMO = 5 * 1024 * 1024; // El límite del bucket.
const STOCK_MAXIMO = 1_000_000; // El límite de la base de datos.
const PRECIO_MAXIMO = Math.floor(Number.MAX_SAFE_INTEGER / 100);

const texto = z.string().regex(/\S/, "no puede estar vacío");
const slug = z
  .string()
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    "no es un slug válido: use minúsculas, números y guiones",
  );

// Las claves desconocidas se rechazan: stockProvisorio es el único stock, así
// que nadie puede anotar una cantidad como si fuera real.
const formato = z.strictObject({
  versionFormato: z.literal(1),
  /** Stock de demostración para todas las variantes; el origen no tiene stock. */
  stockProvisorio: z.int().min(0).max(STOCK_MAXIMO),
  subcategorias: z
    .array(z.strictObject({ categoria: texto, slug, nombre: texto }))
    .default([]),
  productos: z.array(
    z.strictObject({
      slug,
      nombre: texto,
      marca: texto.optional(),
      categoria: texto,
      subcategoria: texto.optional(),
      descripcion: texto,
      opciones: z.array(texto).max(2).default([]),
      variantes: z
        .array(
          z.strictObject({
            valores: z.array(texto),
            /** Pesos enteros. */
            precioArs: z.int().min(0).max(PRECIO_MAXIMO),
          }),
        )
        .min(1),
      imagenes: z
        .array(
          z.strictObject({
            /** Nombre de un archivo de la carpeta imagenes/. */
            archivo: texto,
            textoAlternativo: texto.optional(),
          }),
        )
        .default([]),
    }),
  ),
});

type Archivo = z.infer<typeof formato>;
type Producto = Archivo["productos"][number];

export interface Problema {
  /** Por ejemplo "productos[4].variantes[1].precioArs". */
  readonly ubicacion: string;
  readonly motivo: string;
}

export class ErrorArchivoDemo extends Error {
  constructor(
    ruta: string,
    readonly problemas: readonly Problema[],
    datos?: unknown,
  ) {
    const lineas = problemas.map(
      ({ ubicacion, motivo }) =>
        `- ${ubicacion}${nombreDelProducto(datos, ubicacion)}: ${motivo}`,
    );
    super(`El archivo demo no es válido: ${ruta}\n${lineas.join("\n")}`);
    this.name = "ErrorArchivoDemo";
  }
}

function nombreDelProducto(datos: unknown, ubicacion: string): string {
  const indice = /^productos\[(\d+)\]/.exec(ubicacion)?.[1];
  if (indice === undefined) return "";
  const { productos } = datos as { productos: { slug?: unknown }[] };
  const nombre = productos[Number(indice)]?.slug;
  return typeof nombre === "string" ? ` (producto "${nombre}")` : "";
}

export interface ArchivoDemo {
  readonly catalogo: CatalogSeed;
  /** La foto local de cada ruta de Storage que nombra el catálogo. */
  readonly fotos: ReadonlyMap<string, string>;
}

/**
 * Lee y valida el archivo completo, incluidas las fotos de la carpeta
 * imagenes/ que está a su lado. Lanza ErrorArchivoDemo con todos los problemas.
 */
export async function leerArchivoDemo(ruta: string): Promise<ArchivoDemo> {
  const datos = await leerJson(ruta);
  const leido = formato.safeParse(datos, { error: describir });
  if (!leido.success) {
    throw new ErrorArchivoDemo(ruta, problemasDeForma(leido.error), datos);
  }

  const archivo = leido.data;
  const problemas: Problema[] = [];
  const informar = (ubicacion: string, motivo: string) =>
    problemas.push({ ubicacion, motivo });
  const fotos = new Map<string, string>();
  const carpeta = join(dirname(ruta), "imagenes");

  revisarSubcategorias(archivo, informar);
  const productos: ProductRecord[] = [];
  const slugs = new Set<string>();
  for (const [i, producto] of archivo.productos.entries()) {
    const en = `productos[${i}]`;
    if (slugs.has(producto.slug)) informar(`${en}.slug`, "está repetido");
    slugs.add(producto.slug);
    revisarCategoria(archivo, producto, en, informar);
    revisarDescripcion(producto, en, informar);
    revisarOpciones(producto, en, informar);

    const imagenes = [];
    for (const [j, imagen] of producto.imagenes.entries()) {
      const foto = await revisarFoto(carpeta, imagen.archivo);
      if ("motivo" in foto) {
        informar(`${en}.imagenes[${j}].archivo`, foto.motivo);
        continue;
      }
      fotos.set(foto.ruta, foto.local);
      imagenes.push({
        ruta: foto.ruta,
        textoAlternativo: imagen.textoAlternativo ?? null,
      });
    }
    productos.push(registro(producto, archivo.stockProvisorio, imagenes));
  }

  if (problemas.length > 0) {
    throw new ErrorArchivoDemo(ruta, problemas, datos);
  }
  return { catalogo: catalogo(archivo, productos), fotos };
}

async function leerJson(ruta: string): Promise<unknown> {
  const fallo = (motivo: string) =>
    new ErrorArchivoDemo(ruta, [{ ubicacion: "archivo", motivo }]);
  const contenido = await readFile(ruta, "utf8").catch(() => {
    throw fallo("no existe o no se puede leer");
  });
  try {
    // Algunos editores de Windows guardan con marca de orden de bytes.
    return JSON.parse(contenido.replace(/^\uFEFF/, ""));
  } catch (error) {
    throw fallo(`no es JSON válido: ${(error as Error).message}`);
  }
}

const TIPOS: Record<string, string> = {
  string: "un texto",
  number: "un número",
  int: "un número entero",
  array: "una lista",
  object: "un objeto",
};

const describir: z.core.$ZodErrorMap = (problema) => {
  switch (problema.code) {
    case "invalid_type":
      return `se esperaba ${TIPOS[problema.expected] ?? problema.expected}`;
    case "invalid_value":
      return `debe ser ${problema.values.join(" o ")}`;
    case "too_small":
      return problema.origin === "array"
        ? `necesita al menos ${problema.minimum} elemento`
        : `debe ser al menos ${problema.minimum}`;
    case "too_big":
      return problema.origin === "array"
        ? `admite como máximo ${problema.maximum} elementos`
        : `no puede superar ${problema.maximum}`;
    default:
      return "no es válido";
  }
};

function problemasDeForma(error: z.ZodError): Problema[] {
  return error.issues.flatMap((problema) =>
    problema.code === "unrecognized_keys"
      ? problema.keys.map((clave) => ({
          ubicacion: ubicacion([...problema.path, clave]),
          motivo: "clave desconocida",
        }))
      : [{ ubicacion: ubicacion(problema.path), motivo: problema.message }],
  );
}

function ubicacion(camino: readonly PropertyKey[]): string {
  const unido = camino
    .map((parte) =>
      typeof parte === "number" ? `[${parte}]` : `.${String(parte)}`,
    )
    .join("");
  return unido.replace(/^\./, "") || "archivo";
}

type Informar = (ubicacion: string, motivo: string) => void;

function esCategoria(slugBuscado: string): boolean {
  return sampleCatalog.categories.some((c) => c.slug === slugBuscado);
}

function revisarSubcategorias(archivo: Archivo, informar: Informar): void {
  const vistas = new Set<string>();
  for (const [i, { categoria, slug }] of archivo.subcategorias.entries()) {
    if (!esCategoria(categoria)) {
      informar(
        `subcategorias[${i}].categoria`,
        `categoría desconocida: ${categoria}`,
      );
    }
    const clave = `${categoria}/${slug}`;
    if (vistas.has(clave)) {
      informar(`subcategorias[${i}].slug`, "está repetido en su categoría");
    }
    vistas.add(clave);
  }
}

function revisarCategoria(
  archivo: Archivo,
  { categoria, subcategoria }: Producto,
  en: string,
  informar: Informar,
): void {
  if (!esCategoria(categoria)) {
    informar(`${en}.categoria`, `categoría desconocida: ${categoria}`);
  } else if (
    subcategoria !== undefined &&
    !archivo.subcategorias.some(
      (s) => s.categoria === categoria && s.slug === subcategoria,
    )
  ) {
    informar(
      `${en}.subcategoria`,
      `${subcategoria} no está declarada en subcategorias para ${categoria}`,
    );
  }
}

function revisarDescripcion(
  { descripcion }: Producto,
  en: string,
  informar: Informar,
): void {
  const simple = descripcion
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  const hallada = AFIRMACIONES_PROHIBIDAS.map((t) => t.exec(simple)).find(
    Boolean,
  );
  if (hallada) {
    informar(`${en}.descripcion`, `afirmación prohibida: "${hallada[0]}"`);
  }
}

function revisarOpciones(
  { opciones, variantes }: Producto,
  en: string,
  informar: Informar,
): void {
  if (new Set(opciones).size !== opciones.length) {
    informar(`${en}.opciones`, "hay un nombre de opción repetido");
  }
  const combinaciones = new Set<string>();
  for (const [i, { valores }] of variantes.entries()) {
    const donde = `${en}.variantes[${i}].valores`;
    if (valores.length !== opciones.length) {
      informar(donde, `se esperaban ${opciones.length} valores, uno por opción`);
      continue;
    }
    const combinacion = JSON.stringify(valores);
    if (combinaciones.has(combinacion)) {
      informar(donde, "combinación de opciones repetida");
    }
    combinaciones.add(combinacion);
  }
}

const EXTENSIONES: Record<string, "png" | "jpg" | "webp"> = {
  ".png": "png",
  ".jpg": "jpg",
  ".jpeg": "jpg",
  ".webp": "webp",
};

function contenidoCoincide(contenido: Buffer, extension: string): boolean {
  const empieza = (bytes: string, desde = 0) =>
    contenido.toString("latin1", desde, desde + bytes.length) === bytes;
  switch (extension) {
    case "png":
      return empieza("\x89PNG\r\n\x1a\n");
    case "jpg":
      return empieza("\xff\xd8\xff");
    default:
      return empieza("RIFF") && empieza("WEBP", 8);
  }
}

/** La ruta de Storage de una foto válida, o por qué no sirve. */
async function revisarFoto(
  carpeta: string,
  nombre: string,
): Promise<{ ruta: string; local: string } | { motivo: string }> {
  // Solo un nombre: ninguna referencia puede salir de la carpeta imagenes/.
  if (/[/\\:]|\.\./.test(nombre)) {
    return { motivo: `debe ser solo el nombre de un archivo: ${nombre}` };
  }
  const extension = EXTENSIONES[extname(nombre).toLowerCase()];
  if (!extension) {
    return { motivo: `extensión no admitida (png, jpg o webp): ${nombre}` };
  }
  const local = join(carpeta, nombre);
  const datos = await stat(local).catch(() => null);
  if (!datos?.isFile()) {
    return { motivo: `no existe la foto ${nombre} en ${carpeta}` };
  }
  if (datos.size > TAMANO_MAXIMO) {
    return { motivo: `pesa más de 5 MB: ${nombre}` };
  }
  const contenido = await readFile(local);
  if (!contenidoCoincide(contenido, extension)) {
    return {
      motivo: `el contenido de ${nombre} no coincide con su extensión`,
    };
  }
  const hash = createHash("sha256").update(contenido).digest("hex");
  return { ruta: `demo/${hash}.${extension}`, local };
}

/** Las mismas partes dan siempre el mismo UUID (versión 8). */
function idEstable(partes: readonly unknown[]): string {
  const hex = createHash("sha256")
    .update(JSON.stringify(partes))
    .digest("hex");
  const variante = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `8${hex.slice(13, 16)}`,
    `${variante}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

export function idDeProducto(slugProducto: string): string {
  return idEstable(["demo", slugProducto]);
}

function registro(
  producto: Producto,
  stock: number,
  imagenes: ProductRecord["imagenes"],
): ProductRecord {
  return {
    slug: producto.slug,
    name: producto.nombre,
    description: producto.descripcion,
    categorySlug: producto.categoria,
    slugSubcategoria: producto.subcategoria ?? null,
    marca: producto.marca ?? null,
    status: "published",
    optionNames: producto.opciones as unknown as OptionValues,
    imagenes,
    variants: producto.variantes.map(({ valores, precioArs }) => ({
      id: idEstable(["demo", producto.slug, valores]),
      optionValues: valores as unknown as OptionValues,
      priceCentavos: precioArs * 100,
      stock,
      isActive: true,
    })),
  };
}

function catalogo(
  archivo: Archivo,
  productos: readonly ProductRecord[],
): CatalogSeed {
  const categories = sampleCatalog.categories.map(({ slug, name }) => ({
    slug,
    name,
    subcategorias: archivo.subcategorias
      .filter((s) => s.categoria === slug)
      .map((s) => ({ slug: s.slug, name: s.nombre })),
  }));
  // Última defensa: las reglas del dominio para un producto publicado.
  for (const producto of productos) {
    publishProduct(
      producto,
      categories.find((c) => c.slug === producto.categorySlug)!,
    );
  }
  return { origin: "demo", categories, products: productos };
}
