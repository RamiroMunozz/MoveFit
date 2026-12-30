import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Lo resuelve Next.js y no está instalado: es su módulo vacío.
      "server-only": fileURLToPath(
        new URL(
          "./node_modules/next/dist/compiled/server-only/empty.js",
          import.meta.url,
        ),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Necesitan la base de datos local; las ejecuta vitest.db.config.mts.
    exclude: [...configDefaults.exclude, "tests/db/**"],
    // La primera carga de ESLint es lenta.
    testTimeout: 30_000,
  },
});
