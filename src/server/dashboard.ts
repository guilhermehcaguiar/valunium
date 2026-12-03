import "server-only";
import { civilToday } from "@/domain/dates/dates";
import { listUnpaidStatements } from "@/server/statements";
import { totalBalance } from "@/domain/dashboard/dashboard";
import { aggregateCategorySpending } from "@/domain/dashboard/category-spending";
import { summarizeMonth } from "@/domain/transactions/transactions";
import { listAccounts } from "@/server/accounts";
import { requireUserId } from "@/server/auth";
import { listScheduledTransactions, ensureRecurrenceHorizon } from "@/server/recurrences";
import { listTransactionsByMonth } from "@/server/transactions";

export async function getDashboardSummary(month: string) {
  const userId = await requireUserId();
  await ensureRecurrenceHorizon(userId);
  const [accounts, transactions, scheduled, statements] = await Promise.all([
    listAccounts(userId),
    listTransactionsByMonth(userId, month),
    listScheduledTransactions(userId),
    listUnpaidStatements(userId, civilToday(new Date())),
  ]);

  return {
    scheduled,
    statements,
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
