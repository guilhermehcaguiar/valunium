import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { occurrences, type RecurrenceSchedule } from "@/domain/recurrences/recurrences";
import {
  recurrenceEndDate,
  redistributeInstallments,
  selectSeriesItems,
  selectInstallments,
  type SeriesScope,
} from "@/domain/series/series";
import { statementStatus } from "@/domain/cards/cards";
import { civilToday } from "@/domain/dates/dates";
import { withUser } from "@/server/db";
import { recurrences, transactions, statements, categories } from "@/server/db/schema";

type Change =
  | { operation: "delete" }
  | { operation: "edit"; amount: number; description: string; categoryId?: string; total?: number };

export async function changeRecurrenceSeries(
  userId: string,
  id: string,
  scope: SeriesScope,
  includePosted: boolean,
  change: Change,
  confirmClosedStatement = false,
) {
  return withUser(userId, async (tx) => {
    const [candidate] = await tx
      .select({ seriesId: transactions.seriesId })
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)));
    if (!candidate?.seriesId) return false;
    const [rule] = await tx
      .select()
      .from(recurrences)
      .where(and(eq(recurrences.id, candidate.seriesId), eq(recurrences.userId, userId)))
      .for("update");
    if (!rule) {
      const rows = await tx
        .select({ transaction: transactions, closingDate: statements.closingDate })
        .from(transactions)
        .innerJoin(
          statements,
          and(eq(statements.id, transactions.statementId), eq(statements.userId, userId)),
        )
        .where(and(eq(transactions.userId, userId), eq(transactions.seriesId, candidate.seriesId)))
        .orderBy(asc(statements.id), asc(transactions.id))
        .for("update");
      const target = rows.find((row) => row.transaction.id === id);
      if (!target || target.transaction.seriesIndex === null) return false;
      const items = rows.flatMap((row) =>
        row.transaction.seriesIndex === null
          ? []
          : [{ ...row, index: row.transaction.seriesIndex, status: row.transaction.status }],
      );
      const { selected } = selectInstallments(
        items,
        target.transaction.seriesIndex,
        scope,
        civilToday(new Date()),
        includePosted,
        confirmClosedStatement,
      );
      if (!selected.length && !(change.operation === "edit" && change.total !== undefined))
        return false;
      let amounts: { index: number; amount: number }[] = [];
      if (change.operation === "edit" && change.total !== undefined) {
        const statementIds = [...new Set(rows.map((row) => row.transaction.statementId!))];
        const entries = await tx
          .select({
            statementId: transactions.statementId,
            kind: transactions.kind,
            amount: transactions.amount,
          })
          .from(transactions)
          .where(
            and(eq(transactions.userId, userId), inArray(transactions.statementId, statementIds)),
          );
        const today = civilToday(new Date());
        const totals = new Map<string, { total: number; paid: number }>();
        for (const entry of entries) {
          const value = totals.get(entry.statementId!) ?? { total: 0, paid: 0 };
          if (entry.kind === "expense") value.total += entry.amount;
          if (entry.kind === "refund") value.total -= entry.amount;
          if (entry.kind === "transfer_in") value.paid += entry.amount;
          totals.set(entry.statementId!, value);
        }
        const parts = items.map((item) => {
          const value = totals.get(item.transaction.statementId!) ?? { total: 0, paid: 0 };
          return {
            index: item.index,
            amount: item.transaction.amount,
            paid: statementStatus(today, item.closingDate, value.total, value.paid) === "paid",
          };
        });
        if (
          !confirmClosedStatement &&
          items.some(
            (item) =>
              item.closingDate <= today && !parts.find((part) => part.index === item.index)?.paid,
          )
        )
          return false;
        try {
          amounts = redistributeInstallments(change.total, parts);
        } catch {
          return false;
        }
      }

      if (change.operation === "edit" && change.categoryId) {
        const [category] = await tx
          .select({ id: categories.id })
          .from(categories)
          .where(
            and(
              eq(categories.id, change.categoryId),
              eq(categories.userId, userId),
              eq(categories.kind, "expense"),
              isNull(categories.archivedAt),
            ),
          )
          .for("share");
        if (!category) return false;
      }
      for (const item of selected) {
        const where = and(
          eq(transactions.id, item.transaction.id),
          eq(transactions.userId, userId),
        );
        if (change.operation === "delete") await tx.delete(transactions).where(where);
        else {
          const suffix = item.transaction.description.match(/ \(\d+\/\d+\)$/)?.[0] ?? "";
          await tx
            .update(transactions)
            .set({
              description: change.description.replace(/ \(\d+\/\d+\)$/, "") + suffix,
              ...(change.categoryId ? { categoryId: change.categoryId } : {}),
            })
            .where(where);
        }
      }
      for (const part of amounts) {
        const item = items.find((row) => row.index === part.index)!;
        await tx
          .update(transactions)
          .set({ amount: part.amount })
          .where(and(eq(transactions.userId, userId), eq(transactions.id, item.transaction.id)));
      }
      return true;
    }
    const rows = await tx
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.seriesId, rule.id)))
      .for("update");
    const target = rows.find((row) => row.id === id);
    if (!target || target.seriesIndex === null) return false;
    const items = rows.flatMap((row) =>
      row.seriesIndex === null ? [] : [{ ...row, index: row.seriesIndex }],
    );
    const { selected } = selectSeriesItems(items, target.seriesIndex, scope, includePosted);
    if (!selected.length) return false;
    const statementIds = selected.flatMap((item) => (item.statementId ? [item.statementId] : []));
    if (statementIds.length && !confirmClosedStatement) {
      const closed = await tx
        .select({ closingDate: statements.closingDate })
        .from(statements)
        .where(and(eq(statements.userId, userId), inArray(statements.id, statementIds)))
        .for("update");
      if (closed.some((statement) => statement.closingDate <= civilToday(new Date()))) return false;
    }
    if (selected.length) {
      const where = and(
        eq(transactions.userId, userId),
        eq(transactions.seriesId, rule.id),
        inArray(
          transactions.id,
          selected.map((row) => row.id),
        ),
      );
      if (change.operation === "delete") await tx.delete(transactions).where(where);
      else
        await tx
          .update(transactions)
          .set({ amount: change.amount, description: change.description })
          .where(where);
    }
    if (scope !== "this") {
      if (change.operation === "edit") {
        await tx
          .update(recurrences)
          .set({ amount: change.amount, description: change.description })
          .where(and(eq(recurrences.id, rule.id), eq(recurrences.userId, userId)));
      } else {
        const horizon = rule.materializedUntil > target.date ? rule.materializedUntil : target.date;
        const occurrence = occurrences(
          { ...rule, endDate: null, frequency: rule.frequency as RecurrenceSchedule["frequency"] },
          horizon,
        ).find((item) => item.seriesIndex === target.seriesIndex);
        if (!occurrence) throw new Error("Ocorrência da série não encontrada.");
        const endDate = recurrenceEndDate(
          scope === "all" ? rule.startDate : occurrence.date,
          rule.endDate,
        );
        await tx
          .update(recurrences)
          .set({ endDate })
          .where(and(eq(recurrences.id, rule.id), eq(recurrences.userId, userId)));
      }
    }
    return true;
  });
}
