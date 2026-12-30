import "server-only";
import { Pool, neon } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL não definida");

/** Pool via WebSocket: suporta transações (necessárias para transferências e séries). */
const rootDb = drizzle({ client: new Pool({ connectionString }), schema, casing: "snake_case" });

/** HTTP: cada lote vai numa única requisição e roda como uma transação (sem ida e volta extra). */
const httpDb = drizzleHttp({ client: neon(connectionString), schema, casing: "snake_case" });

export type Tx = Parameters<Parameters<typeof rootDb.transaction>[0]>[0];
export type QueryDb = typeof httpDb;

const actAs = (userId: string) =>
  sql`select set_config('app.user_id', ${userId}, true), set_config('role', 'valunium_app', true)`;

function assertUser(userId: string) {
  if (!userId) throw new Error("acesso ao banco exige o id do usuário autenticado");
}

/**
 * Uma única consulta ou escrita sob RLS (ADR-0012), na mesma requisição HTTP que troca
 * para o papel `valunium_app` e grava `app.user_id`. Use quando não há lógica entre comandos;
 * para transações interativas (ler, decidir, gravar, `for update`), use `withUser`.
 */
export async function asUser<T extends BatchItem<"pg">>(
  userId: string,
  build: (db: QueryDb) => T,
): Promise<T["_"]["result"]> {
  assertUser(userId);
  const [, result] = await httpDb.batch([httpDb.execute(actAs(userId)), build(httpDb)]);
  return result;
}

/**
 * Executa `fn` numa transação interativa sob RLS (ADR-0012): troca para o papel `valunium_app`,
 * que não ignora as políticas, e grava o usuário em `app.user_id`. Assim o banco só
 * enxerga e aceita linhas desse usuário, mesmo se uma consulta esquecer o filtro.
 * Toda função de dados do app passa por aqui; `userId` vem sempre da sessão (requireUserId).
 */
export function withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  assertUser(userId);
  return rootDb.transaction(async (tx) => {
    await tx.execute(actAs(userId));
    return fn(tx);
  });
}

/**
 * Acesso como dono do banco, que ignora RLS. Só para testes e scripts de manutenção:
 * nunca em código acionado por uma requisição do app.
 */
export const adminDb = rootDb;
export { schema };
