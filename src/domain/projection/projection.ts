import { balanceEffect, type BalanceEntry } from "@/domain/balance/balance";
import { monthRange } from "@/domain/dates/dates";
import { add, type Money } from "@/domain/money/money";

export function projectedBalance(
  current: Money,
  entries: readonly (BalanceEntry & { date: string })[],
  month: string,
): Money {
  const end = monthRange(month).end;
  return entries.reduce(
    (balance, entry) =>
      entry.status === "scheduled" && entry.date <= end
        ? add(balance, balanceEffect({ ...entry, status: "posted" }))
        : balance,
    current,
  );
}
