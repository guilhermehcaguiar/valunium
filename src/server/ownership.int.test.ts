import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { adminDb as db } from "@/server/db";
import { accounts, categories, transactions } from "@/server/db/schema";

const suffix = randomUUID();
const userA = `test_int_${suffix}_a`;
const userB = `test_int_${suffix}_b`;

beforeAll(async () => {
  assertDevelopmentDatabaseFromEnvFiles();
  await import("@/server/db");
});

afterAll(async () => {
  await db.delete(transactions).where(eq(transactions.userId, userA));
  await db.delete(transactions).where(eq(transactions.userId, userB));
  await db.delete(categories).where(eq(categories.userId, userA));
  await db.delete(categories).where(eq(categories.userId, userB));
  await db.delete(accounts).where(eq(accounts.userId, userA));
  await db.delete(accounts).where(eq(accounts.userId, userB));
});

describe("integração Postgres: pertencimento garantido no banco", () => {
  it("recusa lançamento com conta de outro usuário", async () => {
    const [accountA] = await db
      .insert(accounts)
      .values({ userId: userA, name: "E2E conta A", type: "checking" })
      .returning();
    const [categoryB] = await db
      .insert(categories)
      .values({ userId: userB, name: "E2E categoria B", kind: "expense" })
      .returning();

    await expect(
      db.insert(transactions).values({
        userId: userB,
        accountId: accountA.id,
        categoryId: categoryB.id,
        kind: "expense",
        amount: 1250,
        currency: "BRL",
        date: "2026-12-03",
        description: "E2E conta cruzada",
      }),
    ).rejects.toThrow();
  });

  it("recusa lançamento com categoria de outro usuário", async () => {
    const [accountB] = await db
      .insert(accounts)
      .values({ userId: userB, name: "E2E conta B", type: "checking" })
      .returning();
    const [categoryA] = await db
      .insert(categories)
      .values({ userId: userA, name: "E2E categoria A", kind: "expense" })
      .returning();

    await expect(
      db.insert(transactions).values({
        userId: userB,
        accountId: accountB.id,
        categoryId: categoryA.id,
        kind: "expense",
        amount: 1250,
        currency: "BRL",
        date: "2026-12-03",
        description: "E2E categoria cruzada",
      }),
    ).rejects.toThrow();
  });

  it("recusa subcategoria cujo pai pertence a outro usuário", async () => {
    const [parentA] = await db
      .insert(categories)
      .values({ userId: userA, name: "E2E categoria pai A", kind: "expense" })
      .returning();

    await expect(
      db.insert(categories).values({
        userId: userB,
        name: "E2E subcategoria B",
        kind: "expense",
        parentId: parentA.id,
      }),
    ).rejects.toThrow();
  });
});
