import { add, money, negate, type Money } from "@/domain/money/money";
import type { EntryKind } from "@/domain/balance/balance";

type SpendingCategory = {
  id: string;
  name: string;
  parentId: string | null;
};

export type CategorySpendingEntry = {
  kind: EntryKind;
  status: "posted" | "scheduled";
  amount: Money;
  category: SpendingCategory | null;
  parentCategory: SpendingCategory | null;
};

export type CategorySpending = {
  total: Money;
  grossTotal: Money;
  categories: { id: string; name: string; amount: Money; grossAmount: Money }[];
};

/** Soma despesas efetivadas por categoria raiz, incluindo os valores das subcategorias. */
export function aggregateCategorySpending(
  entries: readonly CategorySpendingEntry[],
): CategorySpending {
  const totals = new Map<string, { name: string; amount: Money; grossAmount: Money }>();
  let total = money(0, entries[0]?.amount.currency ?? "BRL");

  let grossTotal = money(0, entries[0]?.amount.currency ?? "BRL");

  for (const entry of entries) {
    if (entry.kind === "expense" && entry.status === "posted")
      grossTotal = add(grossTotal, entry.amount);
    if (
      (entry.kind !== "expense" && entry.kind !== "refund") ||
      entry.status !== "posted" ||
      !entry.category
    )
      continue;

    const root = entry.category.parentId ? entry.parentCategory : entry.category;
    if (!root) continue;

    const amount = entry.kind === "refund" ? negate(entry.amount) : entry.amount;
    total = add(total, amount);
    const previous = totals.get(root.id);
    totals.set(root.id, {
      name: root.name,
      amount: add(previous?.amount ?? money(0, entry.amount.currency), amount),
      grossAmount: add(
        previous?.grossAmount ?? money(0, entry.amount.currency),
        entry.kind === "expense" ? entry.amount : money(0, entry.amount.currency),
      ),
    });
  }

  return {
    total,
    grossTotal,
    categories: [...totals.entries()]
      .map(([id, category]) => ({ id, ...category }))
      .sort((a, b) => b.amount.amount - a.amount.amount || a.name.localeCompare(b.name, "pt-BR")),
  };
}

export function categorySpendingPercentage(amount: number, amounts: readonly number[]) {
  const positiveTotal = amounts.reduce((sum, value) => sum + Math.max(0, value), 0);
  return amount > 0 && positiveTotal > 0 ? Math.floor((amount * 100) / positiveTotal) : 0;
}
