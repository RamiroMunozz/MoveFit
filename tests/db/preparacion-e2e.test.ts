import { afterAll, describe, expect, it } from "vitest";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { replaceCatalog } from "../../scripts/catalog/store";
import preparar from "../e2e/global-setup";
import { connect, removeFixtures } from "./support";

const sql = connect();

afterAll(async () => {
  await removeFixtures(sql);
  await replaceCatalog(sql, sampleCatalog);
  await sql.end();
});

const conteo = async () => {
  const [row] = await sql`
    select
      (select count(*)::int from public.products where origin = 'sample')
        as muestra,
      (select count(*)::int from public.products where origin = 'store')
        as store,
      (select min(price_centavos)::int from public.variants) as minimo`;
  return row;
};

describe("la preparación de las pruebas de extremo a extremo", () => {
  it("deja el catálogo ficticio y lo restaura al terminar", async () => {
    await sql`delete from public.products where origin = 'sample'`;

    const restaurar = await preparar();
    expect(await conteo()).toEqual({ muestra: 7, store: 0, minimo: 150000 });

    // Lo que haría una prueba antes de fallar.
    await sql`update public.variants set price_centavos = 1`;
    await restaurar();

    expect(await conteo()).toEqual({ muestra: 7, store: 0, minimo: 150000 });
  });

  it("se niega ante un producto ingresado a mano sin borrar nada", async () => {
    await sql`
      insert into public.products (name) values ('Test fixture store product')`;
    await sql`update public.variants set price_centavos = 1`;

    await expect(preparar()).rejects.toThrow("Test fixture store product");

    expect(await conteo()).toEqual({ muestra: 7, store: 1, minimo: 1 });
  });
});
