import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL não definida");

/** Pool via WebSocket: suporta transações (necessárias para transferências e séries). */
export const db = drizzle({ client: new Pool({ connectionString }), schema, casing: "snake_case" });
export { schema };
