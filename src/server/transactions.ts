import "server-only";
import { alias } from "drizzle-orm/pg-core";
import { and, between, desc, eq, inArray, isNull } from "drizzle-orm";
import { monthRange } from "@/domain/dates/dates";
import { money, type Currency } from "@/domain/money/money";
import { db } from "@/server/db";
import { accounts, categories, transactions } from "@/server/db/schema";

const manualKinds = ["income", "expense"] as const;
export type TransactionKind = (typeof manualKinds)[number];

export type TransactionInput = {
  kind: TransactionKind;
  accountId: string;
  categoryId: string;
  date: string;
  amount: number;
  description: string;
  notes: string | null;
};

export async function listTransactionsByMonth(
  userId: string,
  month: string,
  filters: { kind?: TransactionKind } = {},
) {
  const { start, end } = monthRange(month);
  const parent = alias(categories, "parent_category");
  const rows = await db
    .select({
      id: transactions.id,
      kind: transactions.kind,
      status: transactions.status,
      amount: transactions.amount,
      currency: transactions.currency,
      date: transactions.date,
      description: transactions.description,
      notes: transactions.notes,
      accountId: transactions.accountId,
      accountName: accounts.name,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      parentName: parent.name,
      seriesId: transactions.seriesId,
      transferGroupId: transactions.transferGroupId,
    })
    .from(transactions)
    .innerJoin(accounts, and(eq(accounts.id, transactions.accountId), eq(accounts.userId, userId)))
    .leftJoin(
      categories,
      and(eq(categories.id, transactions.categoryId), eq(categories.userId, userId)),
    )
    .leftJoin(parent, and(eq(parent.id, categories.parentId), eq(parent.userId, userId)))
    .where(
      and(
        eq(transactions.userId, userId),
        between(transactions.date, start, end),
        filters.kind ? eq(transactions.kind, filters.kind) : undefined,
      ),
    )
    .orderBy(desc(transactions.date), desc(transactions.createdAt), desc(transactions.id));

  return rows.map(({ currency, ...row }) => ({
    ...row,
    amount: money(row.amount, currency as Currency),
  }));
}

export type TransactionRow = Awaited<ReturnType<typeof listTransactionsByMonth>>[number];

function manualTransaction(userId: string, id: string) {
  return and(
    eq(transactions.id, id),
    eq(transactions.userId, userId),
    eq(transactions.status, "posted"),
    inArray(transactions.kind, manualKinds),
    isNull(transactions.seriesId),
    isNull(transactions.transferGroupId),
  );
}

type WriteResult = { ok: true } | { ok: false; message: string };

async function saveTransaction(
  userId: string,
  input: TransactionInput,
  id?: string,
): Promise<WriteResult> {
  return db.transaction(async (tx) => {
    const [existing] = id
      ? await tx.select().from(transactions).where(manualTransaction(userId, id)).for("update")
      : [];
    if (id && !existing) return { ok: false, message: "Lançamento não encontrado." };

    const [account] = await tx
      .select({ id: accounts.id, archivedAt: accounts.archivedAt })
      .from(accounts)
      .where(
        and(
          eq(accounts.id, input.accountId),
          eq(accounts.userId, userId),
          eq(accounts.currency, "BRL"),
        ),
      )
      .for("share");
    if (!account || (account.archivedAt && account.id !== existing?.accountId)) {
      return { ok: false, message: "Escolha uma conta disponível." };
    }

    const [category] = await tx
      .select({ id: categories.id, archivedAt: categories.archivedAt })
      .from(categories)
      .where(
        and(
          eq(categories.id, input.categoryId),
          eq(categories.userId, userId),
          eq(categories.kind, input.kind),
        ),
      )
      .for("share");
    if (!category || (category.archivedAt && category.id !== existing?.categoryId)) {
      return { ok: false, message: "Escolha uma categoria disponível para este tipo." };
    }

    if (id) {
      await tx.update(transactions).set(input).where(manualTransaction(userId, id));
    } else {
      await tx.insert(transactions).values({ ...input, userId, status: "posted", currency: "BRL" });
    }
    return { ok: true };
  });
}

export function createTransaction(userId: string, input: TransactionInput) {
  return saveTransaction(userId, input);
}

export function updateTransaction(userId: string, id: string, input: TransactionInput) {
  return saveTransaction(userId, input, id);
}

export async function deleteTransaction(userId: string, id: string) {
  const rows = await db
    .delete(transactions)
    .where(manualTransaction(userId, id))
    .returning({ id: transactions.id });
  return rows.length > 0;
}
