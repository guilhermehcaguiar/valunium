import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["src/**/*.test.ts"],
    exclude: ["src/**/*.int.test.ts", "node_modules/**", "dist/**"],
    environment: "node",
    coverage: { include: ["src/domain/**"] },
  },
});
