import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    environment: "node",
    // These hit a real remote Postgres (Neon). Its serverless compute suspends when idle, and the
    // first queries after a cold start can take several seconds — well past the 5s default.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    setupFiles: ["./vitest.setup.ts"],
    include: ["**/*.integration.test.ts"],
    exclude: ["**/node_modules/**"],
  },
});
