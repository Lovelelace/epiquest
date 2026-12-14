import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

// Performance measurements (CODE-25): kept out of `pnpm test` so CI does not become flaky
// (TEST-05). Run with: pnpm --filter @epiquest/server measure:sync
export default defineConfig({
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    include: ["src/**/*.measure.ts"],
    testTimeout: 120_000,
  },
});
