import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

// Sirve la compilación que hace "npm run test:e2e", con las variables del
// entorno de pruebas que pone scripts/pruebas/ejecutar.ts; Next.js no las
// reemplaza desde .env.local. Los servidores arrancan antes que globalSetup, así
// que se espera el puerto y no una página: si algo falta, la preparación lo
// informa con claridad.
function server(port: number, env: Record<string, string> = {}) {
  return {
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    port,
    env,
    reuseExistingServer: false,
    stdout: "pipe" as const,
    timeout: 180_000,
  };
}

export default defineConfig({
  testDir: "tests/e2e",
  // Comprueba el destino y restaura el catálogo del entorno de pruebas.
  globalSetup: "./tests/e2e/global-setup.ts",
  reporter: "list",
  // En algunos equipos Windows, los navegadores en paralelo se traban en loopback.
  workers: 1,
  use: {
    baseURL,
    locale: "es-AR",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    server(3100),
    // Para las pruebas de falla: un puerto cerrado como base de datos, y la
    // configuración vacía, que Next.js no reemplaza desde .env.local.
    server(3101, { SUPABASE_URL: "http://127.0.0.1:3199" }),
    server(3102, { SUPABASE_URL: "", SUPABASE_PUBLISHABLE_KEY: "" }),
  ],
});
