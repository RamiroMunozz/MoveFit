import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Pruebas que necesitan el entorno de pruebas: npm run test:db. Sin las
// variables que pone el ejecutor, la preparación se niega.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    globalSetup: ["tests/db/global-setup.ts"],
    // Todos los archivos comparten una base de datos.
    fileParallelism: false,
  },
});
