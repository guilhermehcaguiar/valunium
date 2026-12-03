import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { ACCOUNT_TYPES } from "@/domain/accounts/account-types";
import { add, money, type Money } from "@/domain/money/money";
import { createBalanceAdjustment } from "@/domain/adjustments/adjustments";
import { computeBalance, type EntryKind, type EntryStatus } from "@/domain/balance/balance";
import { db } from "@/server/db";
import { accounts, transactions } from "@/server/db/schema";

export type AccountWithBalance = {
  id: string;
  name: string;
  type: (typeof ACCOUNT_TYPES)[number];
  initialBalance: Money;
  balance: Money;
};

/**
 * Lista as contas ativas do usuário com saldo derivado: saldo inicial + efeito
 * dos lançamentos efetivados (mesma regra de `computeBalance`, agregada no banco).
 */
export async function listAccounts(userId: string): Promise<AccountWithBalance[]> {
  const effect = sql<string>`coalesce(sum(case
      when ${transactions.status} <> 'posted' then 0
      when ${transactions.kind} in ('income', 'transfer_in', 'adjustment_in') then ${transactions.amount}
      else -${transactions.amount} end), 0)`;

  const rows = await db
    .select({
      id: accounts.id,
      name: accounts.name,
      type: accounts.type,
      currency: accounts.currency,
      initialBalance: accounts.initialBalance,
      effect,
    })
    .from(accounts)
    .leftJoin(
      transactions,
      and(eq(transactions.accountId, accounts.id), eq(transactions.userId, userId)),
    )
    .where(and(eq(accounts.userId, userId), isNull(accounts.archivedAt)))
    .groupBy(accounts.id)
    .orderBy(asc(accounts.createdAt));

  return rows.map((r) => {
    const currency = r.currency as Money["currency"];
    const initialBalance = money(r.initialBalance, currency);
    return {
      id: r.id,
      name: r.name,
      type: r.type,
      initialBalance,
      balance: add(initialBalance, money(Number(r.effect), currency)),
    };
  });
}

/** Lança o ajuste que leva o saldo derivado da conta investimento ao saldo informado. */
export async function createBalanceAdjustmentEntry(
  userId: string,
  accountId: string,
  reportedAmount: number,
  date: string,
) {
  return db.transaction(async (tx) => {
    const [account] = await tx
      .select({
        id: accounts.id,
        type: accounts.type,
        currency: accounts.currency,
        initialBalance: accounts.initialBalance,
      })
      .from(accounts)
      .where(
        and(eq(accounts.id, accountId), eq(accounts.userId, userId), isNull(accounts.archivedAt)),
      )
      .for("update");
    if (!account || account.type !== "investment")
      return { ok: false as const, message: "Conta de investimento não encontrada." };

    const rows = await tx
      .select({
        kind: transactions.kind,
        status: transactions.status,
        amount: transactions.amount,
        currency: transactions.currency,
      })
      .from(transactions)
      .where(and(eq(transactions.accountId, account.id), eq(transactions.userId, userId)));
    const currency = account.currency as Money["currency"];
    const current = computeBalance(
      money(account.initialBalance, currency),
      rows.map((row) => ({
        kind: row.kind as EntryKind,
        status: row.status as EntryStatus,
        amount: money(row.amount, row.currency as Money["currency"]),
      })),
    );
    const adjustment = createBalanceAdjustment(current, money(reportedAmount, currency));
    if (adjustment) {
      await tx.insert(transactions).values({
        userId,
        accountId: account.id,
        kind: adjustment.kind,
        status: "posted",
        amount: adjustment.amount.amount,
        currency,
        date,
        description: "Ajuste de saldo",
      });
    }
    return { ok: true as const, changed: adjustment !== null };
  });
}

export const accountInput = z.object({
  name: z.string().trim().min(1, "Informe um nome.").max(60, "Use até 60 caracteres."),
  type: z.enum(ACCOUNT_TYPES, { error: "Escolha um tipo." }),
  initialBalance: z.number().int(),
});
export type AccountInput = z.infer<typeof accountInput>;

export async function createAccount(userId: string, input: AccountInput) {
  const [row] = await db
    .insert(accounts)
    .values({ userId, ...input })
    .returning({ id: accounts.id });
  return row;
}

export async function updateAccount(userId: string, id: string, input: AccountInput) {
  const res = await db
    .update(accounts)
    .set(input)
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning({ id: accounts.id });
  return res.length > 0;
}

/** Contas não são excluídas, apenas arquivadas (PRD §4.1). */
export async function archiveAccount(userId: string, id: string) {
  const res = await db
    .update(accounts)
    .set({ archivedAt: new Date() })
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning({ id: accounts.id });
  return res.length > 0;
}
