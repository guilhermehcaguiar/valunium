import "server-only";
import { cache } from "react";
import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { civilToday } from "@/domain/dates/dates";
import {
  addMonths,
  materializationPlan,
  isRecentStartDate,
  isRecurrenceAccountKindAllowed,
  isValidConfirmationDate,
  occurrences,
  type RecurrenceSchedule,
} from "@/domain/recurrences/recurrences";
import { getOrCreatePurchaseStatement } from "@/server/transactions";
import { type Tx, asUser, withUser } from "@/server/db";
import { accounts, categories, recurrences, transactions } from "@/server/db/schema";

type Input = RecurrenceSchedule & {
  accountId: string;
  categoryId: string;
  kind: "income" | "expense";
  amount: number;
  description: string;
};
type Row = typeof recurrences.$inferSelect;

async function materialize(tx: Tx, userId: string, row: Row, horizon: string, initial = false) {
  const plan = materializationPlan(
    { ...row, frequency: row.frequency as RecurrenceSchedule["frequency"] },
    horizon,
    initial ? null : row.materializedUntil,
  );
  for (let offset = 0; offset < plan.length; offset += 500)
    await tx
      .insert(transactions)
      .values(
        plan.slice(offset, offset + 500).map(({ date, seriesIndex }) => ({
          userId,
          accountId: row.accountId,
          categoryId: row.categoryId,
          kind: row.kind,
          status: "scheduled" as const,
          amount: row.amount,
          currency: row.currency,
          description: row.description,
          date,
          seriesId: row.id,
          seriesIndex,
        })),
      )
      .onConflictDoNothing();
  if (horizon > row.materializedUntil)
    await tx
      .update(recurrences)
      .set({ materializedUntil: horizon })
      .where(and(eq(recurrences.userId, userId), eq(recurrences.id, row.id)));
}

export async function createRecurrence(userId: string, input: Input) {
  const today = civilToday(new Date());
  if (!isRecentStartDate(input.startDate, today))
    return {
      ok: false as const,
      message: "A data de início não pode ser anterior aos últimos 31 dias.",
    };
  const horizon = addMonths(today, 12);
  return withUser(userId, async (tx) => {
    const [account] = await tx
      .select()
      .from(accounts)
      .where(
        and(
          eq(accounts.id, input.accountId),
          eq(accounts.userId, userId),
          eq(accounts.currency, "BRL"),
          isNull(accounts.archivedAt),
        ),
      )
      .for("share");
    if (!account || !isRecurrenceAccountKindAllowed(account.type, input.kind))
      return {
        ok: false as const,
        message: "Escolha uma conta disponível; receitas não podem usar cartão de crédito.",
      };
    const [category] = await tx
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.id, input.categoryId),
          eq(categories.userId, userId),
          eq(categories.kind, input.kind),
          isNull(categories.archivedAt),
        ),
      )
      .for("share");
    if (!category)
      return { ok: false as const, message: "Escolha uma categoria disponível para este tipo." };
    const [row] = await tx
      .insert(recurrences)
      .values({ ...input, userId, currency: "BRL", materializedUntil: horizon })
      .returning();
    await materialize(tx, userId, row, horizon, true);
    return { ok: true as const, id: row.id };
  });
}

export async function extendRecurrenceHorizon(userId: string) {
  const today = civilToday(new Date());
  const threshold = addMonths(today, 11);
  const horizon = addMonths(today, 12);
  const due = and(
    eq(recurrences.userId, userId),
    lt(recurrences.materializedUntil, threshold),
    or(isNull(recurrences.endDate), gt(recurrences.endDate, recurrences.materializedUntil)),
  );
  const rows = await asUser(userId, (db) =>
    db.select({ id: recurrences.id }).from(recurrences).where(due).limit(1),
  );
  if (!rows.length) return;
  await withUser(userId, async (tx) => {
    const locked = await tx.select().from(recurrences).where(due).for("update");
    for (const row of locked) await materialize(tx, userId, row, horizon);
  });
}

export async function listRecurrences(userId: string) {
  const rows = await asUser(userId, (db) =>
    db
      .select({
        rule: recurrences,
        categoryName: categories.name,
        categoryIcon: categories.icon,
        categoryColor: categories.color,
      })
      .from(recurrences)
      .leftJoin(
        categories,
        and(eq(categories.id, recurrences.categoryId), eq(categories.userId, userId)),
      )
      .where(eq(recurrences.userId, userId))
      .orderBy(recurrences.description),
  );
  const today = civilToday(new Date());
  const nextSearchHorizon = addMonths(today, 1440);
  return rows.map(({ rule: row, categoryName, categoryIcon, categoryColor }) => ({
    ...row,
    categoryName,
    categoryIcon,
    categoryColor,
    nextDate:
      occurrences(
        { ...row, frequency: row.frequency as RecurrenceSchedule["frequency"] },
        row.startDate > nextSearchHorizon ? row.startDate : nextSearchHorizon,
      ).find((x) => x.date >= today)?.date ?? null,
  }));
}

export async function endRecurrence(userId: string, id: string) {
  const today = civilToday(new Date());
  return withUser(userId, async (tx) => {
    const [row] = await tx
      .select()
      .from(recurrences)
      .where(and(eq(recurrences.id, id), eq(recurrences.userId, userId)))
      .for("update");
    if (!row) return false;
    await tx
      .update(recurrences)
      .set({ endDate: row.endDate && row.endDate < today ? row.endDate : today })
      .where(and(eq(recurrences.id, id), eq(recurrences.userId, userId)));
    await tx
      .delete(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.seriesId, id),
          eq(transactions.status, "scheduled"),
          gt(transactions.date, today),
        ),
      );
    return true;
  });
}

export const ensureRecurrenceHorizon = cache(extendRecurrenceHorizon);

export async function listScheduledTransactions(userId: string) {
  return asUser(userId, (db) =>
    db
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.status, "scheduled"))),
  );
}

export async function confirmScheduledTransaction(
  userId: string,
  id: string,
  amount: number,
  date: string,
  confirmClosedStatement = false,
) {
  if (!isValidConfirmationDate(date, civilToday(new Date()))) return false;
  return withUser(userId, async (tx) => {
    const [snapshot] = await tx
      .select({ accountId: transactions.accountId })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.id, id),
          eq(transactions.status, "scheduled"),
        ),
      );
    if (!snapshot) return false;
    const [account] = await tx
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.id, snapshot.accountId)))
      .for("update");
    const [entry] = await tx
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.id, id),
          eq(transactions.status, "scheduled"),
        ),
      )
      .for("update");
    if (!account || !entry || entry.accountId !== account.id) return false;
    let statementId: string | null = null;
    if (account.type === "credit_card") {
      if (entry.kind !== "expense" || !account.closingDay || !account.dueDay) return false;
      statementId = await getOrCreatePurchaseStatement(
        tx,
        userId,
        { id: account.id, closingDay: account.closingDay, dueDay: account.dueDay },
        date,
        civilToday(new Date()),
        confirmClosedStatement,
      );
      if (!statementId) return false;
    }
    await tx
      .update(transactions)
      .set({
        status: "posted",
        amount,
        date,
        statementId,
        referenceMonth: statementId ? date.slice(0, 7) : null,
      })
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.id, id),
          eq(transactions.status, "scheduled"),
        ),
      );
    return true;
  });
}
