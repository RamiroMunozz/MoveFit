import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import {
  estadoDelCatalogo,
  leerEstadoReinicio,
  reiniciar,
} from "../../scripts/catalog/reset";
import { PUERTOS_DE_PRUEBAS, type LocalEnv } from "../../scripts/catalog/env";
import { replaceCatalog } from "../../scripts/catalog/store";
import { connect, env, removeFixtures } from "./support";

// Ninguna prueba ejecuta un reinicio real: el comando de la CLI es un doble.

const sql = connect();

// El reinicio real solo lee la base de desarrollo; aquí, la de pruebas.
const leer = (destino: LocalEnv) =>
  leerEstadoReinicio(destino, { puerto: PUERTOS_DE_PRUEBAS.base });

beforeAll(async () => {
  await removeFixtures(sql);
  await replaceCatalog(sql, sampleCatalog);
});
afterEach(() => removeFixtures(sql));
afterAll(() => sql.end());

const addStoreProduct = () => sql`
  insert into public.products (name) values ('Test fixture store product')`;

/** Cambia el esquema dentro de una transacción que siempre se revierte. */
async function estadoCon(cambios: readonly string[]) {
  const rollback = new Error("reversión");
  let estado: unknown;
  await expect(
    sql.begin(async (tx) => {
      for (const cambio of cambios) await tx.unsafe(cambio);
      estado = await estadoDelCatalogo(tx);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
  return estado;
}

describe("el estado que ve el reinicio", () => {
  it("no encuentra datos store en el catálogo ficticio", async () => {
    await expect(leer(env)).resolves.toEqual({
      tipo: "sin-datos-store",
    });
  });

  it("nombra los productos y las categorías ingresados a mano", async () => {
    await addStoreProduct();
    await sql`
      insert into public.categories (slug, name, position)
      values ('test-fixture-hand-added', 'Test fixture category', 9)`;

    await expect(leer(env)).resolves.toEqual({
      tipo: "datos-store",
      nombres: ["Test fixture store product", "Test fixture category"],
    });
  });

  it("nombra una marca ingresada a mano que ningún producto usa", async () => {
    await sql`
      insert into public.marcas (nombre) values ('Test fixture store marca')`;

    await expect(leer(env)).resolves.toEqual({
      tipo: "datos-store",
      nombres: ["Test fixture store marca"],
    });
  });

  // Una base anterior a la migración de marcas también se puede reiniciar.
  it("lee el estado de una base que todavía no tiene marcas", async () => {
    await expect(
      estadoCon(["alter table public.marcas rename to otra_marcas"]),
    ).resolves.toEqual({ tipo: "sin-datos-store" });
  });

  it("nombra una subcategoría ingresada a mano sin productos", async () => {
    await sql`
      insert into public.categories (slug, name, padre_id)
      select 'test-fixture-sub', 'Test fixture sub', id from public.categories
      where slug = 'accesorios' and padre_id is null`;

    await expect(leer(env)).resolves.toEqual({
      tipo: "datos-store",
      nombres: ["Test fixture sub"],
    });
  });

  // Una base anterior a la migración de subcategorías también se puede reiniciar.
  it("lee el estado de una base que todavía no tiene subcategorías", async () => {
    await expect(
      estadoCon(["alter table public.categories rename column padre_id to otra"]),
    ).resolves.toEqual({ tipo: "sin-datos-store" });
  });

  it("reconoce una base sin las tablas del catálogo", async () => {
    await expect(
      estadoCon([
        "alter table public.products rename to otra_products",
        "alter table public.categories rename to otra_categories",
      ]),
    ).resolves.toEqual({ tipo: "sin-tablas" });
  });

  it("da por desconocido un estado que no se puede consultar", async () => {
    const url = new URL(env.databaseUrl);
    url.password = "incorrecta";

    await expect(
      leer({ ...env, databaseUrl: url.href }),
    ).resolves.toEqual({ tipo: "desconocido" });
  });
});

describe("el reinicio sobre una base con una marca ingresada a mano", () => {
  it("se niega, no ejecuta nada y la marca sobrevive", async () => {
    await sql`
      insert into public.marcas (nombre) values ('Test fixture store marca')`;
    const ejecutarReinicio = vi.fn(async () => {});

    await expect(
      reiniciar([], {
        cargarEntorno: () => env,
        leerEstado: leer,
        ejecutarReinicio,
        cargarCatalogo: async () => {},
      }),
    ).rejects.toThrow("Test fixture store marca");

    expect(ejecutarReinicio).not.toHaveBeenCalled();
    const [row] = await sql`
      select count(*)::int as total from public.marcas
      where nombre = 'Test fixture store marca'`;
    expect(row?.total).toBe(1);
  });
});

describe("el reinicio sobre una base con una subcategoría ingresada a mano", () => {
  it("se niega, no ejecuta nada y la subcategoría sobrevive", async () => {
    await sql`
      insert into public.categories (slug, name, padre_id)
      select 'test-fixture-sub', 'Test fixture sub', id from public.categories
      where slug = 'accesorios' and padre_id is null`;
    const ejecutarReinicio = vi.fn(async () => {});

    await expect(
      reiniciar([], {
        cargarEntorno: () => env,
        leerEstado: leer,
        ejecutarReinicio,
        cargarCatalogo: async () => {},
      }),
    ).rejects.toThrow("Test fixture sub");

    expect(ejecutarReinicio).not.toHaveBeenCalled();
    const [row] = await sql`
      select count(*)::int as total from public.categories
      where slug = 'test-fixture-sub'`;
    expect(row?.total).toBe(1);
  });
});

describe("el reinicio sobre una base con un producto ingresado a mano", () => {
  it("se niega, no ejecuta nada y el producto sobrevive", async () => {
    await addStoreProduct();
    const ejecutarReinicio = vi.fn(async () => {});

    await expect(
      reiniciar([], {
        cargarEntorno: () => env,
        leerEstado: leer,
        ejecutarReinicio,
        cargarCatalogo: async () => {},
      }),
    ).rejects.toThrow("Test fixture store product");

    expect(ejecutarReinicio).not.toHaveBeenCalled();
    const [row] = await sql`
      select count(*)::int as total from public.products
      where name = 'Test fixture store product'`;
    expect(row?.total).toBe(1);
  });
});
