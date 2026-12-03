import { config } from "dotenv";

const development = config({ path: ".env.development.local", quiet: true }).parsed;
config({ path: ".env.local", quiet: true });

if (development?.DATABASE_URL) {
  process.env.DATABASE_URL = development.DATABASE_URL;
}
