import { balanceEffect, type BalanceEntry } from "@/domain/balance/balance";
import { add, money, subtract, type Money } from "@/domain/money/money";

export interface DatedEntry extends BalanceEntry {
  date: string;
}

export function groupTransactionsByDay<T extends DatedEntry>(entries: readonly T[]) {
  const groups = new Map<string, { date: string; entries: T[]; total: Money }>();
  for (const entry of entries) {
    const group = groups.get(entry.date) ?? {
      date: entry.date,
      entries: [],
      total: money(0, entry.amount.currency),
    };
    group.entries.push(entry);
    group.total = add(group.total, balanceEffect(entry));
    groups.set(entry.date, group);
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export function summarizeMonth(entries: readonly BalanceEntry[]) {
  let income = money(0);
  let expense = money(0);
  for (const entry of entries) {
    if (entry.status !== "posted") continue;
    if (entry.kind === "income") income = add(income, entry.amount);
    if (entry.kind === "expense") expense = add(expense, entry.amount);
  }
  return { income, expense, result: subtract(income, expense) };
}
