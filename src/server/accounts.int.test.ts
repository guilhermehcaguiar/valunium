import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { computeBalance } from "@/domain/balance/balance";
import { money } from "@/domain/money/money";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { archiveAccount, createAccount, listAccounts, updateAccount } from "@/server/accounts";
import {
  archiveCategory,
  createCategory,
  listCategoryTree,
  renameCategory,
} from "@/server/categories";
import {
  createTransaction,
  deleteTransaction,
  listTransactionsByMonth,
  updateTransaction,
} from "@/server/transactions";
import { adminDb as db } from "@/server/db";
import { accounts, categories, transactions } from "@/server/db/schema";

const suffix = randomUUID();
const userA = `test_int_${suffix}_a`;
const userB = `test_int_${suffix}_b`;
const input = { name: "E2E integração conta", type: "checking" as const, initialBalance: 100_000 };
const transactionInput = (accountId: string, categoryId: string, description: string) => ({
  kind: "expense" as const,
  accountId,
  categoryId,
  date: "2026-12-03",
  amount: 1_250,
  description,
  notes: null,
});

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

describe("integração Postgres: contas, categorias e lançamentos", () => {
  it("lista saldos iguais a computeBalance para receitas, despesas, transferência e previsto", async () => {
    const accountA = await createAccount(userA, input);
    const accountB = await createAccount(userA, {
      ...input,
      name: "E2E integração destino",
      initialBalance: 5_000,
    });
    const [category] = await db
      .insert(categories)
      .values({ userId: userA, name: "E2E integração", kind: "expense" })
      .returning();
    const rows = [
      {
        accountId: accountA.id,
        kind: "income" as const,
        status: "posted" as const,
        amount: 20_000,
      },
      {
        accountId: accountA.id,
        kind: "expense" as const,
        status: "posted" as const,
        amount: 3_000,
      },
      { accountId: accountA.id, kind: "refund" as const, status: "posted" as const, amount: 500 },
      {
        accountId: accountA.id,
        kind: "transfer_out" as const,
        status: "posted" as const,
        amount: 4_000,
      },
      {
        accountId: accountB.id,
        kind: "transfer_in" as const,
        status: "posted" as const,
        amount: 4_000,
      },
      {
        accountId: accountA.id,
        kind: "expense" as const,
        status: "scheduled" as const,
        amount: 8_000,
      },
      {
        accountId: accountA.id,
        kind: "adjustment_in" as const,
        status: "posted" as const,
        amount: 2_500,
      },
      {
        accountId: accountA.id,
        kind: "adjustment_out" as const,
        status: "posted" as const,
        amount: 1_000,
      },
    ];
    await db.insert(transactions).values(
      rows.map((row) => ({
        ...row,
        userId: userA,
        categoryId: category.id,
        currency: "BRL",
        date: "2026-12-03",
        description: "E2E integração saldo",
        transferGroupId: row.kind.startsWith("transfer") ? randomUUID() : null,
      })),
    );
    const actual = await listAccounts(userA);
    for (const account of [accountA, accountB]) {
      const entries = rows
        .filter((row) => row.accountId === account.id)
        .map((row) => ({ ...row, amount: money(row.amount) }));
      expect(actual.find((item) => item.id === account.id)?.balance).toEqual(
        computeBalance(money(account.id === accountA.id ? 100_000 : 5_000), entries),
      );
    }
  });

  it("isola cada operação pública contra dados pertencentes ao usuário A", async () => {
    const account = await createAccount(userA, input);
    const [category] = await db
      .insert(categories)
      .values({ userId: userA, name: "E2E isolamento", kind: "expense" })
      .returning();
    const created = await createTransaction(
      userA,
      transactionInput(account.id, category.id, "E2E privativo"),
    );
    expect(created).toEqual({ ok: true });
    const [transaction] = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userA), eq(transactions.description, "E2E privativo")));

    expect(await listAccounts(userB)).toEqual([]);
    expect(await updateAccount(userB, account.id, { ...input, name: "E2E violação" })).toBe(false);
    expect(await archiveAccount(userB, account.id)).toBe(false);
    expect(await listCategoryTree(userB)).toEqual([]);
    expect(
      await createCategory(userB, {
        name: "E2E filho indevido",
        kind: "expense",
        parentId: category.id,
      }),
    ).toMatchObject({ ok: false });
    expect(await renameCategory(userB, category.id, "E2E violação")).toMatchObject({ ok: false });
    expect(await archiveCategory(userB, category.id)).toMatchObject({ ok: false });
    expect(await listTransactionsByMonth(userB, "2026-12")).toEqual([]);
    expect(
      await updateTransaction(
        userB,
        transaction.id,
        transactionInput(account.id, category.id, "E2E violação"),
      ),
    ).toMatchObject({ ok: false });
    expect(await deleteTransaction(userB, transaction.id)).toBe(false);

    const [stillAccount] = await db.select().from(accounts).where(eq(accounts.id, account.id));
    const [stillCategory] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, category.id));
    const [stillTransaction] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction.id));
    expect(stillAccount).toMatchObject({ userId: userA, name: input.name, archivedAt: null });
    expect(stillCategory).toMatchObject({
      userId: userA,
      name: "E2E isolamento",
      archivedAt: null,
    });
    expect(stillTransaction).toMatchObject({ userId: userA, description: "E2E privativo" });
  });
});
