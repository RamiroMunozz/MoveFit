import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // These need the local database; vitest.db.config.mts runs them.
    exclude: [...configDefaults.exclude, "tests/db/**"],
    // The first ESLint load is slow.
    testTimeout: 30_000,
  },
});
