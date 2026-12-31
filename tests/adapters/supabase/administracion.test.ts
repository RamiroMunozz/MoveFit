import { describe, expect, it } from "vitest";
import { createSupabaseAdministracion } from "@/adapters/supabase/administracion";
import { createSupabaseClient } from "@/adapters/supabase/client";
import { errorDeCatalogo } from "@/adapters/supabase/errores";
import type { DatosProducto } from "@/domain/catalog/edicion";
import { centavos } from "@/domain/catalog/money";

const ID = "00000000-0000-4000-8000-000000000010";

/** La API se simula en la red, así el cliente real interpreta las respuestas. */
function administracionQueResponde(body: unknown, status = 200) {
  const pedidos: { url: URL; cuerpo: unknown }[] = [];
  const client = createSupabaseClient(
    { url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_x" },
    async (entrada, opciones) => {
      pedidos.push({
        url: new URL(String(entrada)),
        cuerpo: opciones?.body ? JSON.parse(String(opciones.body)) : null,
      });
      return Response.json(body, { status });
    },
  );
  return { administracion: createSupabaseAdministracion(client), pedidos };
}

const negocio = (message: string, details: string | null = null) => ({
  code: "P0001",
  message,
  details,
  hint: null,
});

const DATOS: DatosProducto = {
  nombre: "Remera Ágil",
  descripcion: "A fictional product.",
  categoriaId: "cat",
  subcategoriaId: null,
  marcaId: "marca",
  precio: centavos(1500000),
  costo: null,
  stock: 4,
};

describe("errorDeCatalogo", () => {
  it.each([
    "no_autorizado",
    "version_desactualizada",
    "transicion_no_valida",
  ] as const)(
    "traduce %s",
    (codigo) => {
      expect(errorDeCatalogo(negocio(codigo))).toEqual({ codigo });
    },
  );

  it.each([[["precio"]], [["descripcion", "categoria", "variante"]]])(
    "traduce no_publicable con lo que falta: %j",
    (faltantes) => {
      const detalle = JSON.stringify({ faltantes });

      expect(errorDeCatalogo(negocio("no_publicable", detalle))).toEqual({
        codigo: "no_publicable",
        faltantes,
      });
    },
  );

  it.each([
    ["sin detalle", null],
    ["con un detalle que no es JSON", "precio"],
    ["sin la lista", "{}"],
    ["con un código desconocido", '{"faltantes":["otro"]}'],
  ])("no traduce no_publicable %s", (_caso, detalle) => {
    expect(errorDeCatalogo(negocio("no_publicable", detalle))).toBeNull();
  });

  it.each([
    ["otro código de negocio", negocio("codigo_desconocido")],
    [
      "un fallo de la base que repite un código",
      { ...negocio("no_autorizado"), code: "42501" },
    ],
  ])("no traduce %s", (_caso, error) => {
    expect(errorDeCatalogo(error)).toBeNull();
  });
});

describe("listar", () => {
  it("suma el stock de las variantes activas", async () => {
    const variante = (stock: number, is_active = true) => ({
      stock,
      is_active,
    });
    const { administracion } = administracionQueResponde([
      {
        id: "a",
        name: "Borrador",
        status: "draft",
        variants: [variante(2), variante(3), variante(7, false)],
      },
      { id: "b", name: "Sin variantes", status: "archived", variants: [] },
    ]);

    expect(await administracion.listar()).toEqual([
      { id: "a", nombre: "Borrador", estado: "draft", stock: 5 },
      { id: "b", nombre: "Sin variantes", estado: "archived", stock: 0 },
    ]);
  });

  it("no confunde un fallo con un catálogo vacío", async () => {
    const { administracion } = administracionQueResponde(
      { message: "sin respuesta" },
      500,
    );

    await expect(administracion.listar()).rejects.toThrow(
      "No se pudo leer el catálogo: sin respuesta",
    );
  });
});

describe("clasificacion", () => {
  /** Cada tabla responde lo suyo. */
  function administracionCon(tablas: Record<string, unknown>, status = 200) {
    const pedidos: URL[] = [];
    const client = createSupabaseClient(
      { url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_x" },
      async (entrada) => {
        const url = new URL(String(entrada));
        pedidos.push(url);
        return Response.json(tablas[url.pathname.split("/").pop()!], {
          status,
        });
      },
    );
    return { administracion: createSupabaseAdministracion(client), pedidos };
  }

  it("agrupa las subcategorías bajo su categoría y devuelve las marcas", async () => {
    const { administracion, pedidos } = administracionCon({
      categories: [
        { id: "c1", name: "Indumentaria", padre_id: null },
        { id: "s1", name: "Mujer", padre_id: "c1" },
        { id: "c2", name: "Accesorios", padre_id: null },
        { id: "s2", name: "Hombre", padre_id: "c1" },
      ],
      marcas: [{ id: "m1", nombre: "Marca Uno" }],
    });

    expect(await administracion.clasificacion()).toEqual({
      categorias: [
        {
          id: "c1",
          nombre: "Indumentaria",
          subcategorias: [
            { id: "s1", nombre: "Mujer" },
            { id: "s2", nombre: "Hombre" },
          ],
        },
        { id: "c2", nombre: "Accesorios", subcategorias: [] },
      ],
      marcas: [{ id: "m1", nombre: "Marca Uno" }],
    });
    const orden = new Map(
      pedidos.map((url) => [url.pathname, url.searchParams.get("order")]),
    );
    expect(orden.get("/rest/v1/categories")).toBe("position.asc,id.asc");
    expect(orden.get("/rest/v1/marcas")).toBe("nombre.asc,id.asc");
  });

  it("no confunde un fallo con una clasificación vacía", async () => {
    const { administracion } = administracionCon(
      {
        categories: { message: "sin respuesta" },
        marcas: { message: "sin respuesta" },
      },
      500,
    );

    await expect(administracion.clasificacion()).rejects.toThrow(
      "No se pudo leer el catálogo: sin respuesta",
    );
  });
});

describe("obtener", () => {
  it("devuelve la ficha guardada, también sin precio ni costo", async () => {
    const { administracion } = administracionQueResponde([
      {
        id: ID,
        slug: null,
        version: 3,
        status: "draft",
        name: "Remera",
        description: "",
        category_id: null,
        subcategoria_id: null,
        marca_id: null,
        costo_centavos: null,
        variants: [
          {
            id: "v1",
            option_values: ["S"],
            price_centavos: 100,
            stock: 2,
            is_active: true,
          },
          {
            id: "v2",
            option_values: ["M"],
            price_centavos: null,
            stock: 0,
            is_active: false,
          },
        ],
      },
    ]);

    expect(await administracion.obtener(ID)).toEqual({
      id: ID,
      slug: null,
      version: 3,
      estado: "draft",
      nombre: "Remera",
      descripcion: "",
      categoriaId: null,
      subcategoriaId: null,
      marcaId: null,
      costo: null,
      variantes: [
        { id: "v1", valores: ["S"], precio: 100, stock: 2, activa: true },
        { id: "v2", valores: ["M"], precio: null, stock: 0, activa: false },
      ],
    });
  });

  it("devuelve null cuando el producto no existe", async () => {
    const { administracion } = administracionQueResponde([]);

    expect(await administracion.obtener(ID)).toBeNull();
  });

  it("devuelve null, sin preguntar, para un id con otra forma", async () => {
    const { administracion, pedidos } = administracionQueResponde([]);

    expect(await administracion.obtener("nuevo")).toBeNull();
    expect(pedidos).toEqual([]);
  });
});

describe("guardar", () => {
  it("envía los datos con la dirección derivada del nombre", async () => {
    const { administracion, pedidos } = administracionQueResponde({
      id: ID,
      slug: "remera-agil",
      version: 1,
    });

    const resultado = await administracion.guardar(ID, null, DATOS);

    expect(resultado).toEqual({ ok: true, valor: { id: ID, version: 1 } });
    expect(pedidos.map(({ url }) => url.pathname)).toEqual([
      "/rest/v1/rpc/guardar_producto",
    ]);
    expect(pedidos[0]!.cuerpo).toEqual({
      p_id: ID,
      p_version: null,
      p_datos: {
        nombre: "Remera Ágil",
        slug: "remera-agil",
        descripcion: "A fictional product.",
        categoria_id: "cat",
        subcategoria_id: null,
        marca_id: "marca",
        precio: 1500000,
        costo: null,
        stock: 4,
      },
    });
  });

  it("devuelve un rechazo previsto como resultado", async () => {
    const { administracion } = administracionQueResponde(
      negocio("version_desactualizada"),
      400,
    );

    expect(await administracion.guardar(ID, 2, DATOS)).toEqual({
      ok: false,
      error: { codigo: "version_desactualizada" },
    });
  });

  it("rechaza la promesa ante cualquier otro error", async () => {
    const { administracion } = administracionQueResponde(
      { code: "23514", message: "violates check constraint" },
      400,
    );

    await expect(administracion.guardar(ID, 2, DATOS)).rejects.toThrow(
      "No se pudo guardar el producto: violates check constraint",
    );
  });
});

describe("cambiarEstado", () => {
  it("envía la versión vista y devuelve la nueva", async () => {
    const { administracion, pedidos } = administracionQueResponde(5);

    const resultado = await administracion.cambiarEstado(ID, 4, "published");

    expect(resultado).toEqual({ ok: true, valor: { version: 5 } });
    expect(pedidos[0]!.url.pathname).toBe(
      "/rest/v1/rpc/cambiar_estado_producto",
    );
    expect(pedidos[0]!.cuerpo).toEqual({
      p_id: ID,
      p_version: 4,
      p_estado: "published",
    });
  });

  it("devuelve qué falta para publicar", async () => {
    const { administracion } = administracionQueResponde(
      negocio("no_publicable", '{"faltantes":["precio"]}'),
      400,
    );

    expect(await administracion.cambiarEstado(ID, 1, "published")).toEqual({
      ok: false,
      error: { codigo: "no_publicable", faltantes: ["precio"] },
    });
  });

  it("devuelve como rechazo una transición no admitida", async () => {
    const { administracion } = administracionQueResponde(
      negocio("transicion_no_valida"),
      400,
    );

    expect(await administracion.cambiarEstado(ID, 1, "draft")).toEqual({
      ok: false,
      error: { codigo: "transicion_no_valida" },
    });
  });
});
