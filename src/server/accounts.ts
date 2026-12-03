import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { ACCOUNT_TYPES } from "@/domain/accounts/account-types";
import { add, money, type Money } from "@/domain/money/money";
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
      when ${transactions.kind} in ('income', 'transfer_in') then ${transactions.amount}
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
