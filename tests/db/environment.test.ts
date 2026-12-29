import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { loadLocalEnv } from "../../scripts/catalog/env";

// Only statuses and versions are asserted, so a failure prints no configured
// value.
describe("the local environment", () => {
  const env = loadLocalEnv();

  async function status(path: string, apikey: string): Promise<number> {
    const response = await fetch(new URL(path, env.supabaseUrl), {
      headers: { apikey },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    return response.status;
  }

  it("reaches PostgreSQL 15 or later through the database URL", async () => {
    const sql = postgres(env.databaseUrl, { max: 1 });
    try {
      const [row] = await sql`
        select current_setting('server_version_num')::int as version`;

      expect(row.version).toBeGreaterThanOrEqual(150000);
    } finally {
      await sql.end();
    }
  });

  it("has the project root as the API URL", () => {
    expect(new URL(env.supabaseUrl).pathname).toBe("/");
  });

  it("has an API that accepts the publishable key", async () => {
    expect(await status("/storage/v1/bucket", env.publishableKey)).toBe(200);
  });

  // Also catches the two keys pasted into each other's variable.
  it("lets only the secret key use an administration endpoint", async () => {
    const path = "/auth/v1/admin/users?per_page=1";

    expect(await status(path, env.secretKey)).toBe(200);
    expect([401, 403]).toContain(await status(path, env.publishableKey));
  });
});
