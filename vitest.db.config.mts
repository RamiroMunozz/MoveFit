import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests that need the local database: npm run test:db.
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
    // All files share one database.
    fileParallelism: false,
  },
});
