import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { adminDb, asUser, withUser } from "@/server/db";
import { accounts } from "@/server/db/schema";

const suffix = randomUUID();
const userA = `test_int_${suffix}_rls_a`;
const userB = `test_int_${suffix}_rls_b`;
let accountB: string;

beforeAll(async () => {
  assertDevelopmentDatabaseFromEnvFiles();
  await adminDb.insert(accounts).values({ userId: userA, name: "RLS conta A", type: "checking" });
  [{ id: accountB }] = await adminDb
    .insert(accounts)
    .values({ userId: userB, name: "RLS conta B", type: "checking" })
    .returning({ id: accounts.id });
});

afterAll(async () => {
  await adminDb.delete(accounts).where(eq(accounts.userId, userA));
  await adminDb.delete(accounts).where(eq(accounts.userId, userB));
});

describe("integração Postgres: RLS isola os usuários mesmo sem filtro na consulta", () => {
  it("consulta sem filtro de usuário só devolve as linhas do usuário da sessão", async () => {
    const rows = await withUser(userA, (tx) =>
      tx.select({ userId: accounts.userId }).from(accounts),
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.userId === userA)).toBe(true);
  });

  it("asUser (lote HTTP) também só enxerga e grava as linhas do usuário", async () => {
    const rows = await asUser(userA, (db) => db.select({ userId: accounts.userId }).from(accounts));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.userId === userA)).toBe(true);
    const updated = await asUser(userA, (db) =>
      db.update(accounts).set({ name: "invadida" }).where(eq(accounts.id, accountB)).returning(),
    );
    expect(updated).toHaveLength(0);
    await expect(
      asUser(userA, (db) =>
        db.insert(accounts).values({ userId: userB, name: "forjada", type: "checking" }),
      ),
    ).rejects.toThrow();
    await expect(asUser("", (db) => db.select().from(accounts))).rejects.toThrow();
  });

  it("não altera nem apaga linhas de outro usuário", async () => {
    const updated = await withUser(userA, (tx) =>
      tx.update(accounts).set({ name: "invadida" }).where(eq(accounts.id, accountB)).returning(),
    );
    const deleted = await withUser(userA, (tx) =>
      tx.delete(accounts).where(eq(accounts.id, accountB)).returning(),
    );
    expect(updated).toHaveLength(0);
    expect(deleted).toHaveLength(0);
    const [row] = await adminDb.select().from(accounts).where(eq(accounts.id, accountB));
    expect(row.name).toBe("RLS conta B");
  });

  it("recusa gravar uma linha em nome de outro usuário", async () => {
    await expect(
      withUser(userA, (tx) =>
        tx.insert(accounts).values({ userId: userB, name: "forjada", type: "checking" }),
      ),
    ).rejects.toThrow();
  });

  it("o papel restrito sem usuário definido não enxerga nenhuma linha", async () => {
    const rows = await adminDb.transaction(async (tx) => {
      await tx.execute(sql`select set_config('role', 'valunium_app', true)`);
      return tx.select().from(accounts);
    });
    expect(rows).toHaveLength(0);
  });

  it("recusa withUser sem usuário", () => {
    expect(() => withUser("", async () => null)).toThrow();
  });
});

describe("integração Postgres: toda tabela do app tem RLS com política", () => {
  it("nenhuma tabela pública fica sem RLS", async () => {
    const result = await adminDb.execute(sql`
      select c.relname as table, c.relrowsecurity as rls,
        (select count(*) from pg_policy p where p.polrelid = c.oid)::int as policies
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'`);
    const missing = (result.rows as { table: string; rls: boolean; policies: number }[]).filter(
      (row) => !row.rls || row.policies === 0,
    );
    expect(missing).toEqual([]);
  });
});
