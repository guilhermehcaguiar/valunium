type BudgetEntry = {
  categoryId: string | null;
  parentId: string | null;
  kind: string;
  status: string;
  amount: number;
};

/** Entries must already be filtered by the selected accrual month and currency. */
export function budgetProgress(categoryId: string, limit: number, entries: BudgetEntry[]) {
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error("Invalid budget limit");
  let spent = 0;
  for (const entry of entries) {
    if (
      entry.status !== "posted" ||
      (entry.categoryId !== categoryId && entry.parentId !== categoryId)
    )
      continue;
    if (!Number.isSafeInteger(entry.amount) || entry.amount < 0) throw new Error("Invalid amount");
    if (entry.kind === "expense") spent += entry.amount;
    if (entry.kind === "refund") spent -= entry.amount;
    if (!Number.isSafeInteger(spent)) throw new Error("Amount exceeds safe range");
  }
  return { spent, percentage: Math.max(0, Math.min(100, Math.floor((spent / limit) * 100))) };
}

export function budgetForMonth<T extends { validFromMonth: string }>(
  versions: T[],
  month: string,
): T | undefined {
  return versions
    .filter((version) => version.validFromMonth <= month)
    .sort((a, b) => b.validFromMonth.localeCompare(a.validFromMonth))[0];
}

export function budgetThresholds(spent: number, limit: number): (80 | 100)[] {
  if (!Number.isSafeInteger(spent) || !Number.isSafeInteger(limit) || limit <= 0)
    throw new Error("Invalid budget amount");
  const scaled = BigInt(spent) * BigInt(100);
  const result: (80 | 100)[] = [];
  if (scaled >= BigInt(limit) * BigInt(80)) result.push(80);
  if (scaled >= BigInt(limit) * BigInt(100)) result.push(100);
  return result;
}

export function belongsToBudgetMonth(
  entry: { date: string; referenceMonth: string | null },
  month: string,
): boolean {
  return (entry.referenceMonth ?? entry.date.slice(0, 7)) === month;
}
