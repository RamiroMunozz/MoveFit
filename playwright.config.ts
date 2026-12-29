import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "tests/e2e",
  reporter: "list",
  // Parallel browsers stall on loopback requests on some Windows machines.
  workers: 1,
  use: {
    baseURL,
    locale: "es-AR",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // A fresh production build, so the test runs against what ships.
    command:
      "npm run build && npm run start -- --hostname 127.0.0.1 --port 3100",
    url: baseURL,
    reuseExistingServer: false,
    stdout: "pipe",
    timeout: 180_000,
  },
});
