import { defineConfig } from "vitest/config";

// Embedded PostgreSQL (PGlite): starting the database and replaying every migration takes
// several seconds when `pnpm test` runs all packages in parallel.
const PGLITE_TIMEOUT_MS = 30_000;

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    testTimeout: PGLITE_TIMEOUT_MS,
    hookTimeout: PGLITE_TIMEOUT_MS,
  },
});
