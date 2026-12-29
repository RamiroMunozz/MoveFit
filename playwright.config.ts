import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "tests/e2e",
  reporter: "list",
  // En algunos equipos Windows, los navegadores en paralelo se traban en loopback.
  workers: 1,
  use: {
    baseURL,
    locale: "es-AR",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Compilación de producción nueva, para probar lo que se publica.
    command:
      "npm run build && npm run start -- --hostname 127.0.0.1 --port 3100",
    url: baseURL,
    reuseExistingServer: false,
    stdout: "pipe",
    timeout: 180_000,
  },
});
