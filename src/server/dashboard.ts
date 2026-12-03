import "server-only";
import { totalBalance } from "@/domain/dashboard/dashboard";
import { aggregateCategorySpending } from "@/domain/dashboard/category-spending";
import { summarizeMonth } from "@/domain/transactions/transactions";
import { listAccounts } from "@/server/accounts";
import { requireUserId } from "@/server/auth";
import { listTransactionsByMonth } from "@/server/transactions";

export async function getDashboardSummary(month: string) {
  const userId = await requireUserId();
  const [accounts, transactions] = await Promise.all([
    listAccounts(userId),
    listTransactionsByMonth(userId, month),
  ]);

  return {
    totalBalance: totalBalance(accounts),
    month: summarizeMonth(transactions),
    categorySpending: aggregateCategorySpending(
      transactions.map((transaction) => ({
        ...transaction,
        category:
          transaction.categoryId && transaction.categoryName
            ? {
                id: transaction.categoryId,
                name: transaction.categoryName,
                parentId: transaction.categoryParentId,
              }
            : null,
        parentCategory:
          transaction.parentId && transaction.parentName
            ? {
                id: transaction.parentId,
                name: transaction.parentName,
                parentId: null,
              }
            : null,
      })),
    ),
  };
}
