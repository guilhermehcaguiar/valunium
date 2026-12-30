import "server-only";
import { civilToday } from "@/domain/dates/dates";
import { listUnpaidStatements } from "@/server/statements";
import { projectedTotalBalance, totalBalance } from "@/domain/dashboard/dashboard";
import { aggregateCategorySpending } from "@/domain/dashboard/category-spending";
import { summarizeMonth } from "@/domain/transactions/transactions";
import { listAccounts } from "@/server/accounts";
import { listScheduledTransactions, ensureRecurrenceHorizon } from "@/server/recurrences";
import { listTransactionsByMonth } from "@/server/transactions";
import { asUser } from "@/server/db";
import { accounts as accountTable } from "@/server/db/schema";
import { eq } from "drizzle-orm";

export async function getDashboardSummary(userId: string, month: string) {
  await ensureRecurrenceHorizon(userId);
  const [accounts, transactions, scheduled, statements, anyAccounts] = await Promise.all([
    listAccounts(userId, month),
    listTransactionsByMonth(userId, month),
    listScheduledTransactions(userId),
    listUnpaidStatements(userId, civilToday(new Date())),
    asUser(userId, (db) =>
      db
        .select({ id: accountTable.id })
        .from(accountTable)
        .where(eq(accountTable.userId, userId))
        .limit(1),
    ),
  ]);

  return {
    scheduled,
    hasAccounts: anyAccounts.length > 0,
    statements,
    totalBalance: totalBalance(accounts),
    projectedBalance: projectedTotalBalance(
      accounts.map((account) => ({
        ...account,
        projectedBalance: account.projectedBalance ?? account.balance,
      })),
    ),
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
