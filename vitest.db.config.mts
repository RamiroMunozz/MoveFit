import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Pruebas que necesitan la base de datos local: npm run test:db.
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
