import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { budgetForMonth, budgetProgress } from "@/domain/budgets/budgets";
import { asUser } from "@/server/db";
import { budgets, categories } from "@/server/db/schema";
import { listTransactionsByMonth } from "@/server/transactions";

export async function listBudgets(userId: string, month: string) {
  const [cats, versions, entries] = await Promise.all([
    asUser(userId, (db) =>
      db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.userId, userId),
            eq(categories.kind, "expense"),
            isNull(categories.archivedAt),
          ),
        ),
    ),
    asUser(userId, (db) => db.select().from(budgets).where(eq(budgets.userId, userId))),
    listTransactionsByMonth(userId, month),
  ]);
  return cats.map((category) => {
    const version = budgetForMonth(
      versions.filter((item) => item.categoryId === category.id),
      month,
    );
    const limit = version?.amount ?? null;
    const calculated = budgetProgress(
      category.id,
      limit ?? 1,
      entries
        .filter((entry) => entry.amount.currency === "BRL")
        .map((entry) => ({
          ...entry,
          amount: entry.amount.amount,
          parentId: entry.categoryParentId,
        })),
    );
    const progress = limit === null ? null : calculated;
    return { category, limit, progress, spent: calculated.spent };
  });
}

export async function saveBudget(
  userId: string,
  categoryId: string,
  month: string,
  amount: number | null,
) {
  const [category] = await asUser(userId, (db) =>
    db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          eq(categories.id, categoryId),
          eq(categories.userId, userId),
          eq(categories.kind, "expense"),
          isNull(categories.archivedAt),
        ),
      ),
  );
  if (!category) throw new Error("Categoria não encontrada.");
  await asUser(userId, (db) =>
    db
      .insert(budgets)
      .values({ userId, categoryId, validFromMonth: month, amount })
      .onConflictDoUpdate({
        target: [budgets.userId, budgets.categoryId, budgets.validFromMonth],
        set: { amount },
      }),
  );
}
