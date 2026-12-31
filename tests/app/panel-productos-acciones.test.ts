import { beforeEach, describe, expect, it, vi } from "vitest";
import { guardarProducto } from "@/app/panel/(marco)/productos/acciones";
import type { AdministracionCatalogo } from "@/domain/catalog/administracion";
import type { FichaProducto, VarianteFicha } from "@/domain/catalog/edicion";
import { centavos } from "@/domain/catalog/money";

// La acción de guardar. La barrera y el catálogo se reemplazan; el esquema, las
// reglas del dominio y la redirección de Next.js son reales.
const panel = vi.hoisted(() => ({
  abrirPanel: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/composition/panel", () => ({ abrirPanel: panel.abrirPanel }));
vi.mock("next/cache", () => ({ refresh: panel.refresh }));

const ID = "00000000-0000-4000-8000-000000000010";
const CATEGORIA = "00000000-0000-4000-8000-000000000020";

const ENTRADA = {
  id: ID,
  version: 3 as number | null,
  nombre: "  Remera  ",
  descripcion: "Tela liviana.",
  categoriaId: CATEGORIA as string | null,
  subcategoriaId: null,
  marcaId: null,
  precio: "15.000",
  costo: "",
  stock: "4",
};

const variante = (cambios: Partial<VarianteFicha> = {}): VarianteFicha => ({
  id: "v1",
  valores: [],
  precio: centavos(1_500_000),
  stock: 4,
  activa: true,
  ...cambios,
});

const ficha = (variantes: VarianteFicha[]): FichaProducto => ({
  id: ID,
  slug: "remera",
  version: 3,
  estado: "draft",
  nombre: "Remera",
  descripcion: "",
  categoriaId: CATEGORIA,
  subcategoriaId: null,
  marcaId: null,
  costo: null,
  variantes,
});

const catalogo = {
  obtener: vi.fn<AdministracionCatalogo["obtener"]>(),
  guardar: vi.fn<AdministracionCatalogo["guardar"]>(),
};

beforeEach(() => {
  vi.resetAllMocks();
  panel.abrirPanel.mockResolvedValue({ catalogo });
  catalogo.obtener.mockResolvedValue(ficha([variante()]));
  catalogo.guardar.mockResolvedValue({
    ok: true,
    valor: { id: ID, version: 4 },
  });
});

const datosGuardados = () => catalogo.guardar.mock.calls[0]![2];

describe("guardarProducto", () => {
  it("no guarda nada para quien no es el dueño", async () => {
    panel.abrirPanel.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(guardarProducto(ENTRADA)).rejects.toThrow("NEXT_REDIRECT");

    expect(catalogo.guardar).not.toHaveBeenCalled();
  });

  it("guarda lo validado con la versión vista y refresca la pantalla", async () => {
    expect(await guardarProducto(ENTRADA)).toEqual({ ok: true, version: 4 });

    expect(catalogo.guardar).toHaveBeenCalledWith(ID, 3, {
      nombre: "Remera",
      descripcion: "Tela liviana.",
      categoriaId: CATEGORIA,
      subcategoriaId: null,
      marcaId: null,
      precio: 1_500_000,
      costo: null,
      stock: 4,
    });
    expect(panel.refresh).toHaveBeenCalledOnce();
  });

  it("lleva un alta a la página del producto, sin dejar atrás el formulario nuevo", async () => {
    await expect(
      guardarProducto({ ...ENTRADA, version: null }),
    ).rejects.toEqual(
      expect.objectContaining({
        digest: expect.stringContaining(
          `NEXT_REDIRECT;replace;/panel/productos/${ID}?creado=1;`,
        ),
      }),
    );

    expect(catalogo.obtener).not.toHaveBeenCalled();
    expect(catalogo.guardar).toHaveBeenCalledWith(
      ID,
      null,
      expect.objectContaining({ nombre: "Remera" }),
    );
  });

  it("devuelve un mensaje por cada campo que falla y no guarda", async () => {
    const resultado = await guardarProducto({
      ...ENTRADA,
      nombre: " ",
      categoriaId: null,
      precio: "-5",
    });

    expect(resultado).toEqual({
      ok: false,
      mensaje: "Revise los campos marcados.",
      errores: {
        nombre: "Escriba el nombre del producto.",
        categoriaId: "Elija una categoría.",
        precio: "Escriba el precio en pesos enteros, sin signos ni decimales.",
      },
    });
    expect(catalogo.guardar).not.toHaveBeenCalled();
  });

  it.each([
    ["una clave desconocida", { ...ENTRADA, estado: "published" }],
    ["un id que no es un UUID", { ...ENTRADA, id: "otro" }],
    ["una versión que no es un entero", { ...ENTRADA, version: "3" }],
    ["un campo que no es texto", { ...ENTRADA, precio: 15000 }],
    ["nada", null],
  ])("rechaza %s sin guardar", async (_caso, entrada) => {
    expect(await guardarProducto(entrada)).toEqual({
      ok: false,
      mensaje: "No se pudo leer el formulario. Recargue la página.",
    });
    expect(catalogo.guardar).not.toHaveBeenCalled();
  });

  describe("con precios distintos guardados", () => {
    beforeEach(() => {
      catalogo.obtener.mockResolvedValue(
        ficha([
          variante({ valores: ["S"] }),
          variante({ id: "v2", valores: ["M"], precio: centavos(2_000_000) }),
        ]),
      );
    });

    it("no los borra con un precio vacío", async () => {
      const resultado = await guardarProducto({ ...ENTRADA, precio: "" });

      expect(resultado).toMatchObject({
        ok: false,
        errores: { precio: expect.stringContaining("precios distintos") },
      });
      expect(catalogo.guardar).not.toHaveBeenCalled();
    });

    it("los unifica cuando el dueño escribe uno", async () => {
      await guardarProducto({ ...ENTRADA, precio: "18000" });

      expect(datosGuardados()).toMatchObject({ precio: 1_800_000 });
    });
  });

  it("con opciones no toma el stock del formulario", async () => {
    catalogo.obtener.mockResolvedValue(ficha([variante({ valores: ["S"] })]));

    expect(await guardarProducto({ ...ENTRADA, stock: "muchos" })).toEqual({
      ok: true,
      version: 4,
    });
    expect(datosGuardados()).toMatchObject({ stock: 0 });
  });

  it("pide recargar si el producto cambió desde que se abrió", async () => {
    catalogo.guardar.mockResolvedValue({
      ok: false,
      error: { codigo: "version_desactualizada" },
    });

    expect(await guardarProducto(ENTRADA)).toEqual({
      ok: false,
      mensaje:
        "El producto cambió desde que abrió esta pantalla. Recargue la página antes de guardar.",
    });
    expect(panel.refresh).not.toHaveBeenCalled();
  });

  it("dice qué no puede faltar en un producto publicado", async () => {
    catalogo.guardar.mockResolvedValue({
      ok: false,
      error: { codigo: "no_publicable", faltantes: ["descripcion", "precio"] },
    });

    expect(await guardarProducto(ENTRADA)).toEqual({
      ok: false,
      mensaje:
        "No se guardó: un producto publicado necesita descripción y precio.",
    });
  });

  it("avisa si la base ya no reconoce al dueño", async () => {
    catalogo.guardar.mockResolvedValue({
      ok: false,
      error: { codigo: "no_autorizado" },
    });

    expect(await guardarProducto(ENTRADA)).toEqual({
      ok: false,
      mensaje: "Su cuenta no puede guardar cambios.",
    });
  });
});
