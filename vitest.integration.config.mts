import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "server-only": new URL("./src/server/test-support/server-only.ts", import.meta.url).pathname,
    },
  },
  test: {
    include: ["src/**/*.int.test.ts"],
    setupFiles: ["./src/server/test-support/load-integration-env.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
