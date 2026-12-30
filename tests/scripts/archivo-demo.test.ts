import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ErrorArchivoDemo,
  leerArchivoDemo,
} from "../../scripts/catalog/archivo-demo";

// Solo datos ficticios en una carpeta temporal: nunca se lee /demo/.

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 2]);
const WEBP = Buffer.from("RIFF\0\0\0\0WEBPVP8 ", "latin1");

function datos() {
  return {
    versionFormato: 1,
    stockProvisorio: 7,
    subcategorias: [
      { categoria: "indumentaria", slug: "ficticia", nombre: "Ficticia" },
    ],
    productos: [
      {
        slug: "remera-inventada",
        nombre: "Remera inventada",
        marca: "Marca Inventada",
        categoria: "indumentaria",
        subcategoria: "ficticia",
        descripcion: "Remera lisa inventada para pruebas.",
        opciones: ["Talle", "Color"],
        variantes: [
          { valores: ["S", "Gris"], precioArs: 1234 },
          { valores: ["M", "Gris"], precioArs: 1500 },
        ],
        imagenes: [
          { archivo: "frente.png", textoAlternativo: "vista de frente" },
          { archivo: "dorso.jpg" },
        ],
      },
      {
        slug: "botella-inventada",
        nombre: "Botella inventada",
        categoria: "accesorios",
        descripcion: "Botella inventada con curva suave.",
        variantes: [{ valores: [] as string[], precioArs: 0 }],
      },
    ],
  };
}

// Los casos cambian el archivo válido de maneras que sus tipos no permiten.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Cambio = (archivo: any) => void;

let carpeta: string;

beforeEach(async () => {
  carpeta = await mkdtemp(join(tmpdir(), "movefit-demo-"));
  await mkdir(join(carpeta, "imagenes"));
  await foto("frente.png", PNG);
  await foto("dorso.jpg", JPG);
});

afterEach(async () => {
  await rm(carpeta, { recursive: true, force: true });
});

function foto(nombre: string, contenido: Buffer): Promise<void> {
  return writeFile(join(carpeta, "imagenes", nombre), contenido);
}

async function archivo(cambio: Cambio = () => {}): Promise<string> {
  const contenido = datos();
  cambio(contenido);
  const ruta = join(carpeta, "catalogo.json");
  await writeFile(ruta, JSON.stringify(contenido));
  return ruta;
}

async function rechazo(ruta: string): Promise<ErrorArchivoDemo> {
  const error = await leerArchivoDemo(ruta).then(
    () => null,
    (causa: unknown) => causa,
  );
  expect(error).toBeInstanceOf(ErrorArchivoDemo);
  return error as ErrorArchivoDemo;
}

async function problemas(cambio: Cambio) {
  return (await rechazo(await archivo(cambio))).problemas;
}

function problema(ubicacion: string, motivo: string) {
  return { ubicacion, motivo: expect.stringContaining(motivo) };
}

describe("un archivo demo válido", () => {
  it("se convierte en un catálogo de origen demo, con los precios en centavos", async () => {
    const { catalogo } = await leerArchivoDemo(await archivo());

    expect(catalogo.origin).toBe("demo");
    expect(catalogo.products).toMatchObject([
      {
        slug: "remera-inventada",
        name: "Remera inventada",
        marca: "Marca Inventada",
        categorySlug: "indumentaria",
        slugSubcategoria: "ficticia",
        status: "published",
        optionNames: ["Talle", "Color"],
        variants: [
          { optionValues: ["S", "Gris"], priceCentavos: 123400 },
          { optionValues: ["M", "Gris"], priceCentavos: 150000 },
        ],
      },
      { slug: "botella-inventada", categorySlug: "accesorios" },
    ]);
  });

  it("usa las tres categorías principales con solo las subcategorías del archivo", async () => {
    const { catalogo } = await leerArchivoDemo(await archivo());

    expect(catalogo.categories).toEqual([
      { slug: "suplementos", name: "Suplementos", subcategorias: [] },
      {
        slug: "indumentaria",
        name: "Indumentaria",
        subcategorias: [{ slug: "ficticia", name: "Ficticia" }],
      },
      { slug: "accesorios", name: "Accesorios", subcategorias: [] },
    ]);
  });

  it("aplica el stock provisorio a todas las variantes", async () => {
    const { catalogo } = await leerArchivoDemo(await archivo());
    const variantes = catalogo.products.flatMap((p) => p.variants);

    expect(variantes.map((v) => [v.stock, v.isActive])).toEqual([
      [7, true],
      [7, true],
      [7, true],
    ]);
  });

  it("no inventa marca, subcategoría, opciones ni imágenes", async () => {
    const { catalogo } = await leerArchivoDemo(await archivo());

    expect(catalogo.products[1]).toMatchObject({
      marca: null,
      slugSubcategoria: null,
      optionNames: [],
      imagenes: [],
      variants: [{ optionValues: [] }],
    });
  });

  it("da ids de variante estables, distintos y con forma de UUID", async () => {
    const ids = async (cambio?: Cambio) =>
      (await leerArchivoDemo(await archivo(cambio))).catalogo.products
        .flatMap((p) => p.variants)
        .map((v) => v.id);
    const primera = await ids();

    expect(new Set(primera).size).toBe(3);
    for (const id of primera) {
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    }
    // El id depende del slug y de los valores, no del precio ni de la posición.
    expect(
      await ids((a) => {
        a.productos.reverse();
        a.productos[0].variantes[0].precioArs = 99;
      }),
    ).toEqual([primera[2], primera[0], primera[1]]);
  });

  it("nombra cada foto con su contenido e indica dónde está el archivo", async () => {
    await foto("lado.webp", WEBP);
    await foto("copia.JPEG", JPG);
    const { catalogo, fotos } = await leerArchivoDemo(
      await archivo((a) => {
        a.productos[1].imagenes = [
          { archivo: "lado.webp" },
          { archivo: "copia.JPEG" },
        ];
      }),
    );
    const ruta = (contenido: Buffer, extension: string) =>
      `demo/${createHash("sha256").update(contenido).digest("hex")}.${extension}`;

    expect(catalogo.products.map((p) => p.imagenes)).toEqual([
      [
        { ruta: ruta(PNG, "png"), textoAlternativo: "vista de frente" },
        { ruta: ruta(JPG, "jpg"), textoAlternativo: null },
      ],
      [
        { ruta: ruta(WEBP, "webp"), textoAlternativo: null },
        { ruta: ruta(JPG, "jpg"), textoAlternativo: null },
      ],
    ]);
    expect([...fotos.keys()].sort()).toEqual(
      [ruta(PNG, "png"), ruta(JPG, "jpg"), ruta(WEBP, "webp")].sort(),
    );
    expect(fotos.get(ruta(PNG, "png"))).toBe(
      join(carpeta, "imagenes", "frente.png"),
    );
  });
});

describe("la forma del archivo", () => {
  it.each<[string, Cambio, string, string]>([
    ["una versión desconocida", (a) => (a.versionFormato = 2), "versionFormato", "1"],
    ["sin stock provisorio", (a) => delete a.stockProvisorio, "stockProvisorio", "número"],
    ["un stock provisorio negativo", (a) => (a.stockProvisorio = -1), "stockProvisorio", "0"],
    ["un stock provisorio fraccionario", (a) => (a.stockProvisorio = 1.5), "stockProvisorio", "entero"],
    ["un stock provisorio excesivo", (a) => (a.stockProvisorio = 1_000_001), "stockProvisorio", "1000000"],
    ["una clave desconocida en la raíz", (a) => (a.nota = "x"), "nota", "clave desconocida"],
    ["una clave desconocida en un producto", (a) => (a.productos[0].destacado = true), "productos[0].destacado", "clave desconocida"],
    ["un stock por variante", (a) => (a.productos[0].variantes[1].stock = 3), "productos[0].variantes[1].stock", "clave desconocida"],
    ["un producto sin nombre", (a) => delete a.productos[1].nombre, "productos[1].nombre", "texto"],
    ["una descripción en blanco", (a) => (a.productos[1].descripcion = "  "), "productos[1].descripcion", "vacío"],
    ["una marca en blanco", (a) => (a.productos[0].marca = " "), "productos[0].marca", "vacío"],
    ["un texto alternativo en blanco", (a) => (a.productos[0].imagenes[0].textoAlternativo = ""), "productos[0].imagenes[0].textoAlternativo", "vacío"],
    ["un precio negativo", (a) => (a.productos[1].variantes[0].precioArs = -5), "productos[1].variantes[0].precioArs", "0"],
    ["un precio con centavos", (a) => (a.productos[0].variantes[0].precioArs = 10.5), "productos[0].variantes[0].precioArs", "entero"],
    ["un precio que no se puede guardar", (a) => (a.productos[0].variantes[0].precioArs = 90_071_992_547_410), "productos[0].variantes[0].precioArs", "90071992547409"],
    ["un producto sin variantes", (a) => (a.productos[1].variantes = []), "productos[1].variantes", "1"],
    ["tres opciones", (a) => (a.productos[0].opciones = ["A", "B", "C"]), "productos[0].opciones", "2"],
    ["un valor de opción en blanco", (a) => (a.productos[0].variantes[0].valores[1] = " "), "productos[0].variantes[0].valores[1]", "vacío"],
  ])("rechaza %s", async (_caso, cambio, ubicacion, motivo) => {
    expect(await problemas(cambio)).toContainEqual(problema(ubicacion, motivo));
  });
});

describe("las reglas del catálogo", () => {
  it.each<[string, Cambio, string, string]>([
    ["un slug de producto mal formado", (a) => (a.productos[1].slug = "Botella Inventada"), "productos[1].slug", "slug"],
    ["un slug de producto repetido", (a) => (a.productos[1].slug = "remera-inventada"), "productos[1].slug", "repetido"],
    ["un slug de subcategoría mal formado", (a) => (a.subcategorias[0].slug = "-x"), "subcategorias[0].slug", "slug"],
    ["una subcategoría repetida", (a) => a.subcategorias.push({ ...a.subcategorias[0] }), "subcategorias[1].slug", "repetid"],
    ["una subcategoría de una categoría desconocida", (a) => (a.subcategorias[0].categoria = "calzado"), "subcategorias[0].categoria", "calzado"],
    ["una categoría desconocida", (a) => (a.productos[1].categoria = "calzado"), "productos[1].categoria", "calzado"],
    ["una subcategoría sin declarar", (a) => (a.productos[0].subcategoria = "otra"), "productos[0].subcategoria", "otra"],
    ["la subcategoría de otra categoría", (a) => (a.productos[0].categoria = "accesorios"), "productos[0].subcategoria", "ficticia"],
    ["un nombre de opción repetido", (a) => (a.productos[0].opciones = ["Talle", "Talle"]), "productos[0].opciones", "repetid"],
    ["una variante con valores de menos", (a) => (a.productos[0].variantes[1].valores = ["M"]), "productos[0].variantes[1].valores", "2"],
    ["una combinación repetida", (a) => (a.productos[0].variantes[1].valores = ["S", "Gris"]), "productos[0].variantes[1].valores", "repetida"],
    ["dos variantes sin opciones", (a) => a.productos[1].variantes.push({ valores: [], precioArs: 1 }), "productos[1].variantes[1].valores", "repetida"],
  ])("rechaza %s", async (_caso, cambio, ubicacion, motivo) => {
    expect(await problemas(cambio)).toContainEqual(problema(ubicacion, motivo));
  });

  it.each([
    "Mejora el rendimiento.",
    "Es SALUDABLE.",
    "Ayuda a adelgazar.",
    "Quema grasa al usarlo.",
    "Ideal para la pérdida de peso.",
    "Aumenta la masa muscular.",
    "Previene enfermedades.",
    "Cura el dolor.",
    "Refuerza el sistema inmunológico.",
  ])("rechaza una afirmación prohibida: %s", async (descripcion) => {
    expect(
      await problemas((a) => (a.productos[1].descripcion = descripcion)),
    ).toEqual([problema("productos[1].descripcion", "afirmación prohibida")]);
  });

  it("acepta palabras que solo se parecen a una afirmación", async () => {
    const descripcion =
      "Banda de resistencia media, con curvas, procurada y segura.";
    const { catalogo } = await leerArchivoDemo(
      await archivo((a) => (a.productos[1].descripcion = descripcion)),
    );

    expect(catalogo.products[1]?.description).toBe(descripcion);
  });

  it("informa todos los problemas, con la ubicación y el producto", async () => {
    const error = await rechazo(
      await archivo((a) => {
        a.productos[0].categoria = "calzado";
        a.productos[1].descripcion = "Saludable.";
      }),
    );

    expect(error.problemas.map((p) => p.ubicacion)).toEqual([
      "productos[0].categoria",
      "productos[1].descripcion",
    ]);
    expect(error.message).toContain(
      'productos[1].descripcion (producto "botella-inventada")',
    );
  });
});

describe("los archivos", () => {
  it("nombra un archivo demo que no existe", async () => {
    const ruta = join(carpeta, "no-existe.json");

    expect((await rechazo(ruta)).message).toContain(ruta);
  });

  it("rechaza un archivo que no es JSON", async () => {
    const ruta = join(carpeta, "roto.json");
    await writeFile(ruta, "{ versionFormato:");

    expect((await rechazo(ruta)).message).toContain("JSON");
  });

  it("nombra una foto que no existe", async () => {
    expect(
      await problemas((a) => (a.productos[0].imagenes[1].archivo = "falta.png")),
    ).toEqual([problema("productos[0].imagenes[1].archivo", "falta.png")]);
  });

  it("acepta una foto de 5 MB y rechaza una más grande", async () => {
    const limite = 5 * 1024 * 1024;
    await foto("frente.png", Buffer.concat([PNG], limite));
    const ruta = await archivo();
    await expect(leerArchivoDemo(ruta)).resolves.toHaveProperty("fotos.size", 2);

    await foto("frente.png", Buffer.concat([PNG], limite + 1));

    expect((await rechazo(ruta)).problemas).toEqual([
      problema("productos[0].imagenes[0].archivo", "5 MB"),
    ]);
  });

  it.each([
    ["falsa.png", JPG],
    ["falsa.jpg", PNG],
    ["falsa.webp", Buffer.from("RIFF\0\0\0\0WAVEfmt ", "latin1")],
  ])(
    "rechaza %s: el contenido no coincide con la extensión",
    async (nombre, contenido) => {
      await foto(nombre, contenido);

      expect(
        await problemas((a) => (a.productos[0].imagenes[0].archivo = nombre)),
      ).toEqual([problema("productos[0].imagenes[0].archivo", "contenido")]);
    },
  );

  it("rechaza una extensión que no es de imagen admitida", async () => {
    await foto("dibujo.svg", Buffer.from("<svg/>"));

    expect(
      await problemas((a) => (a.productos[0].imagenes[0].archivo = "dibujo.svg")),
    ).toEqual([problema("productos[0].imagenes[0].archivo", "extensión")]);
  });

  it.each([
    "../frente.png",
    "..\\frente.png",
    "otra/frente.png",
    "otra\\frente.png",
    "..",
    "C:frente.png",
  ])("rechaza el nombre de foto %s", async (nombre) => {
    // El archivo existe fuera de imagenes/: no se debe poder leer.
    await writeFile(join(carpeta, "frente.png"), PNG);

    expect(
      await problemas((a) => (a.productos[0].imagenes[0].archivo = nombre)),
    ).toEqual([problema("productos[0].imagenes[0].archivo", "solo el nombre")]);
  });
});

describe("el ejemplo versionado", () => {
  // Se valida una copia: no puede depender de nada fuera de su carpeta.
  async function ejemplo() {
    const copia = join(carpeta, "ejemplo");
    await cp(join("scripts", "catalog", "ejemplo-demo"), copia, {
      recursive: true,
    });
    return leerArchivoDemo(join(copia, "catalogo.json"));
  }

  it("se valida por sí solo y trae todas las fotos que nombra", async () => {
    const { catalogo, fotos } = await ejemplo();
    const rutas = catalogo.products.flatMap((p) =>
      p.imagenes.map((i) => i.ruta),
    );

    expect(rutas.length).toBeGreaterThan(0);
    expect([...fotos.keys()].sort()).toEqual([...new Set(rutas)].sort());
  });

  it("muestra un producto con opciones y otro que sigue sin ellas", async () => {
    const { catalogo } = await ejemplo();

    expect(
      catalogo.products.map((p) => [
        p.slug,
        p.optionNames,
        p.variants.map((v) => v.optionValues),
      ]),
    ).toEqual([
      ["remera-ejemplo", ["Color"], [["Negro"], ["Gris"]]],
      ["botella-ejemplo", [], [[]]],
    ]);
  });
});
