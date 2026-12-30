import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { civilToday, monthRange } from "@/domain/dates/dates";
import { statementDates, statementMonth, validateCard } from "@/domain/cards/cards";
import { ACCOUNT_TYPES } from "@/domain/accounts/account-types";
import { add, money, type Money } from "@/domain/money/money";
import { createBalanceAdjustment } from "@/domain/adjustments/adjustments";
import { computeBalance, type EntryKind, type EntryStatus } from "@/domain/balance/balance";
import { asUser, withUser } from "@/server/db";
import { accounts, recurrences, statements, transactions } from "@/server/db/schema";

export type AccountWithBalance = {
  id: string;
  name: string;
  type: (typeof ACCOUNT_TYPES)[number];
  initialBalance: Money;
  balance: Money;
  projectedBalance?: Money;
  creditLimit: number | null;
  closingDay: number | null;
  dueDay: number | null;
};

/**
 * Lista as contas ativas do usuário com saldo derivado: saldo inicial + efeito
 * dos lançamentos efetivados (mesma regra de `computeBalance`, agregada no banco).
 */
export async function listAccounts(
  userId: string,
  projectionMonth?: string,
): Promise<AccountWithBalance[]> {
  const effect = sql<string>`coalesce(sum(case
      when ${transactions.status} <> 'posted' then 0
      when ${transactions.kind} in ('income', 'refund', 'transfer_in', 'adjustment_in') then ${transactions.amount}
      else -${transactions.amount} end), 0)`;

  const end = projectionMonth ? monthRange(projectionMonth).end : null;
  const scheduledEffect = sql<string>`coalesce(sum(case
      when ${transactions.status} <> 'scheduled' or ${transactions.date} > ${end} then 0
      when ${transactions.kind} in ('income', 'refund', 'transfer_in', 'adjustment_in') then ${transactions.amount}
      else -${transactions.amount} end), 0)`;

  const rows = await asUser(userId, (db) =>
    db
      .select({
        id: accounts.id,
        name: accounts.name,
        type: accounts.type,
        currency: accounts.currency,
        initialBalance: accounts.initialBalance,
        creditLimit: accounts.creditLimit,
        closingDay: accounts.closingDay,
        dueDay: accounts.dueDay,
        effect,
        scheduledEffect,
      })
      .from(accounts)
      .leftJoin(
        transactions,
        and(eq(transactions.accountId, accounts.id), eq(transactions.userId, userId)),
      )
      .where(and(eq(accounts.userId, userId), isNull(accounts.archivedAt)))
      .groupBy(accounts.id)
      .orderBy(asc(accounts.createdAt)),
  );

  return rows.map((r) => {
    const currency = r.currency as Money["currency"];
    const initialBalance = money(r.initialBalance, currency);
    return {
      id: r.id,
      name: r.name,
      type: r.type,
      creditLimit: r.creditLimit,
      closingDay: r.closingDay,
      dueDay: r.dueDay,
      initialBalance,
      balance: add(initialBalance, money(Number(r.effect), currency)),
      projectedBalance: projectionMonth
        ? add(
            add(initialBalance, money(Number(r.effect), currency)),
            money(Number(r.scheduledEffect), currency),
          )
        : undefined,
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
  return withUser(userId, async (tx) => {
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

export const accountInput = z
  .object({
    name: z.string().trim().min(1, "Informe um nome.").max(60, "Use até 60 caracteres."),
    type: z.enum(ACCOUNT_TYPES, { error: "Escolha um tipo." }),
    initialBalance: z.number().int(),
    creditLimit: z.number().nullable().optional(),
    closingDay: z.number().nullable().optional(),
    dueDay: z.number().nullable().optional(),
  })
  .superRefine((input, ctx) => {
    if (
      input.type === "credit_card" &&
      !validateCard({
        creditLimit: input.creditLimit ?? 0,
        closingDay: input.closingDay ?? 0,
        dueDay: input.dueDay ?? 0,
      })
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["creditLimit"],
        message: "Informe limite positivo e dias entre 1 e 31.",
      });
    }
  });
export type AccountInput = z.infer<typeof accountInput>;

export async function createAccount(userId: string, input: AccountInput) {
  const [row] = await asUser(userId, (db) =>
    db
      .insert(accounts)
      .values({
        userId,
        ...input,
        creditLimit: input.type === "credit_card" ? input.creditLimit : null,
        closingDay: input.type === "credit_card" ? input.closingDay : null,
        dueDay: input.type === "credit_card" ? input.dueDay : null,
      })
      .returning({ id: accounts.id }),
  );
  return row;
}

export async function updateAccount(userId: string, id: string, input: AccountInput) {
  return withUser(userId, async (tx) => {
    const [account] = await tx
      .select()
      .from(accounts)
      .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
      .for("update");
    if (!account) return false;
    if ((account.type === "credit_card") !== (input.type === "credit_card")) {
      const [statement] = await tx
        .select({ id: statements.id })
        .from(statements)
        .where(and(eq(statements.userId, userId), eq(statements.accountId, id)))
        .limit(1);
      const [entry] = await tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.accountId, id),
            sql`${transactions.statementId} is not null`,
          ),
        )
        .limit(1);
      const [recurrence] = await tx
        .select({ id: recurrences.id })
        .from(recurrences)
        .where(and(eq(recurrences.userId, userId), eq(recurrences.accountId, id)))
        .limit(1);
      if (statement || entry || recurrence) return false;
    }
    await tx
      .update(accounts)
      .set({
        ...input,
        creditLimit: input.type === "credit_card" ? input.creditLimit : null,
        closingDay: input.type === "credit_card" ? input.closingDay : null,
        dueDay: input.type === "credit_card" ? input.dueDay : null,
      })
      .where(and(eq(accounts.id, id), eq(accounts.userId, userId)));
    if (
      account.type === "credit_card" &&
      !account.closingDay &&
      input.type === "credit_card" &&
      input.closingDay &&
      input.dueDay
    ) {
      const entries = await tx
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.accountId, id),
            sql`${transactions.kind} in ('expense', 'refund')`,
            isNull(transactions.statementId),
          ),
        );
      for (const entry of entries) {
        const month = statementMonth(entry.date, input.closingDay);
        const dates = statementDates(month, input.closingDay, input.dueDay);
        const today = civilToday(new Date());
        const [statement] = await tx
          .insert(statements)
          .values({ userId, accountId: id, referenceMonth: month, ...dates })
          .onConflictDoUpdate({
            target: [statements.accountId, statements.referenceMonth],
            set: {
              closingDate: sql`case when ${statements.closingDate} > ${today} then ${dates.closingDate} else ${statements.closingDate} end`,
              dueDate: sql`case when ${statements.closingDate} > ${today} then ${dates.dueDate} else ${statements.dueDate} end`,
            },
          })
          .returning({ id: statements.id });
        await tx
          .update(transactions)
          .set({ statementId: statement.id, referenceMonth: entry.date.slice(0, 7) })
          .where(and(eq(transactions.id, entry.id), eq(transactions.userId, userId)));
      }
    }
    return true;
  });
}

/** Contas não são excluídas, apenas arquivadas (PRD §4.1). */
export async function archiveAccount(userId: string, id: string) {
  const res = await asUser(userId, (db) =>
    db
      .update(accounts)
      .set({ archivedAt: new Date() })
      .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
      .returning({ id: accounts.id }),
  );
  return res.length > 0;
}

/** Lista apenas as contas arquivadas pertencentes ao usuário. */
export async function listArchivedAccounts(userId: string) {
  return asUser(userId, (db) =>
    db
      .select({ id: accounts.id, name: accounts.name, type: accounts.type })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), sql`${accounts.archivedAt} is not null`))
      .orderBy(asc(accounts.createdAt)),
  );
}

export async function unarchiveAccount(userId: string, id: string) {
  const rows = await asUser(userId, (db) =>
    db
      .update(accounts)
      .set({ archivedAt: null })
      .where(
        and(
          eq(accounts.id, id),
          eq(accounts.userId, userId),
          sql`${accounts.archivedAt} is not null`,
        ),
      )
      .returning({ id: accounts.id }),
  );
  return rows.length > 0;
}
