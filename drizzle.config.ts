import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Dev usa o branch "dev" do Neon (.env.development.local) com fallback para .env.local.
config({ path: [".env.development.local", ".env.local"], quiet: true });

export default defineConfig({
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL! },
  strict: true,
});
