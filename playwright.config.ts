import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";

// Mesmo ambiente do `next dev`: branch "dev" do Neon + chaves do Clerk de desenvolvimento.
loadEnv({ path: [".env.development.local", ".env.local"], quiet: true });

const authFile = "playwright/.auth/user.json";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Mais workers que isso só disputam o mesmo `next dev` + Neon e geram falhas de tempo.
  workers: process.env.CI ? 2 : 4,
  // Fluxos longos contra `next dev` + Neon passam de 30s quando vários specs rodam em paralelo.
  timeout: 60_000,
  // Actions no `next dev` levam alguns segundos sob carga paralela (várias idas ao Neon).
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "setup", testMatch: /global\.setup\.ts/ },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], storageState: authFile },
      dependencies: ["setup"],
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], storageState: authFile },
      dependencies: ["setup"],
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "pnpm dev", url: "http://localhost:3000", reuseExistingServer: true },
});
