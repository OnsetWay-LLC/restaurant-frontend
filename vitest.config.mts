import {
  defineConfig,
} from "vitest/config";

/*
 * ==========================================
 * UNIT TESTS
 * ==========================================
 *
 * One root runner for every workspace.
 *
 * Tests live next to the code they cover:
 *
 * packages/<name>/src/**\/*.test.ts
 * apps/<name>/src/**\/*.test.ts(x)
 * tools/**\/*.test.mjs (dev tools)
 */
export default defineConfig({
  test: {
    include: [
      "packages/*/src/**/*.test.{ts,tsx}",
      "apps/*/src/**/*.test.{ts,tsx}",
      "tools/**/*.test.mjs",
    ],

    environment:
      "node",

    restoreMocks:
      true,
  },
});
