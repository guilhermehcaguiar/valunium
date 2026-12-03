import { add, money, type Money } from "@/domain/money/money";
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
  categories: { id: string; name: string; amount: Money }[];
};

/** Soma despesas efetivadas por categoria raiz, incluindo os valores das subcategorias. */
export function aggregateCategorySpending(
  entries: readonly CategorySpendingEntry[],
): CategorySpending {
  const totals = new Map<string, { name: string; amount: Money }>();
  let total = money(0, entries[0]?.amount.currency ?? "BRL");

  for (const entry of entries) {
    if (entry.kind !== "expense" || entry.status !== "posted" || !entry.category) continue;

    const root = entry.category.parentId ? entry.parentCategory : entry.category;
    if (!root) continue;

    total = add(total, entry.amount);
    const previous = totals.get(root.id);
    totals.set(root.id, {
      name: root.name,
      amount: add(previous?.amount ?? money(0, entry.amount.currency), entry.amount),
    });
  }

  return {
    total,
    categories: [...totals.entries()]
      .map(([id, category]) => ({ id, ...category }))
      .sort((a, b) => b.amount.amount - a.amount.amount || a.name.localeCompare(b.name, "pt-BR")),
  };
}
