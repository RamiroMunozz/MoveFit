import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { loadLocalEnv } from "../../scripts/catalog/env";

// Solo se comprueban estados y versiones, así un fallo no muestra ningún valor
// configurado.
describe("el entorno local", () => {
  const env = loadLocalEnv();

  async function status(path: string, apikey: string): Promise<number> {
    const response = await fetch(new URL(path, env.supabaseUrl), {
      headers: { apikey },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    return response.status;
  }

  it("accede a PostgreSQL 15 o posterior mediante la URL de la base de datos", async () => {
    const sql = postgres(env.databaseUrl, { max: 1 });
    try {
      const [row] = await sql`
        select current_setting('server_version_num')::int as version`;

      expect(row.version).toBeGreaterThanOrEqual(150000);
    } finally {
      await sql.end();
    }
  });

  it("tiene la raíz del proyecto como URL de la API", () => {
    expect(new URL(env.supabaseUrl).pathname).toBe("/");
  });

  it("tiene una API que acepta la clave publicable", async () => {
    expect(await status("/storage/v1/bucket", env.publishableKey)).toBe(200);
  });

  // También detecta las dos claves pegadas en la variable de la otra.
  it("solo permite a la clave secreta usar un endpoint de administración", async () => {
    const path = "/auth/v1/admin/users?per_page=1";

    expect(await status(path, env.secretKey)).toBe(200);
    expect([401, 403]).toContain(await status(path, env.publishableKey));
  });
});
