import "server-only";
import { and, eq } from "drizzle-orm";
import { asUser } from "@/server/db";
import { accounts, categories, statements, transactions } from "@/server/db/schema";
import {
  selectDashboardStatements,
  statementDates,
  statementMonth,
  statementStatus,
} from "@/domain/cards/cards";
import { listAccounts } from "@/server/accounts";
import { availableLimit } from "@/domain/cards/cards";
import { money } from "@/domain/money/money";

export async function getStatement(
  userId: string,
  accountId: string,
  month: string | null,
  today: string,
) {
  const [account] = await asUser(userId, (db) =>
    db
      .select()
      .from(accounts)
      .where(
        and(
          eq(accounts.id, accountId),
          eq(accounts.userId, userId),
          eq(accounts.type, "credit_card"),
        ),
      ),
  );
  if (!account || !account.closingDay || !account.dueDay || !account.creditLimit) return null;
  month ??= statementMonth(today, account.closingDay);
  const [statement] = await asUser(userId, (db) =>
    db
      .select()
      .from(statements)
      .where(
        and(
          eq(statements.userId, userId),
          eq(statements.accountId, account.id),
          eq(statements.referenceMonth, month),
        ),
      ),
  );
  const dates = statement ?? statementDates(month, account.closingDay, account.dueDay);
  const entries = statement
    ? await asUser(userId, (db) =>
        db
          .select({ entry: transactions, categoryName: categories.name })
          .from(transactions)
          .leftJoin(
            categories,
            and(eq(categories.id, transactions.categoryId), eq(categories.userId, userId)),
          )
          .where(
            and(
              eq(transactions.userId, userId),
              eq(transactions.accountId, account.id),
              eq(transactions.statementId, statement.id),
            ),
          ),
      ).then((rows) => rows.map(({ entry, categoryName }) => ({ ...entry, categoryName })))
    : [];
  const total = entries
    .filter((entry) => entry.kind === "expense" || entry.kind === "refund")
    .reduce((sum, entry) => sum + (entry.kind === "refund" ? -entry.amount : entry.amount), 0);
  const paid = entries
    .filter((entry) => entry.kind === "transfer_in")
    .reduce((sum, entry) => sum + entry.amount, 0);
  const card = (await listAccounts(userId)).find((item) => item.id === account.id);
  return {
    availableLimit: card ? availableLimit(money(account.creditLimit), card.balance) : null,
    account,
    statementId: statement?.id ?? null,
    paid: money(paid),
    remaining: money(Math.max(0, total - paid)),
    dates,
    entries,
    total: money(total),
    status: statementStatus(today, dates.closingDate, total, paid),
  };
}

/** Faturas com saldo pendente, calculado a partir dos lançamentos do usuário. */
export async function listUnpaidStatements(userId: string, today: string) {
  const rows = await asUser(userId, (db) =>
    db
      .select({
        statement: statements,
        accountName: accounts.name,
        kind: transactions.kind,
        amount: transactions.amount,
      })
      .from(statements)
      .innerJoin(accounts, and(eq(accounts.id, statements.accountId), eq(accounts.userId, userId)))
      .leftJoin(
        transactions,
        and(
          eq(transactions.statementId, statements.id),
          eq(transactions.userId, userId),
          eq(transactions.accountId, accounts.id),
        ),
      )
      .where(eq(statements.userId, userId)),
  );
  const grouped = new Map<
    string,
    {
      id: string;
      accountId: string;
      accountName: string;
      referenceMonth: string;
      dueDate: string;
      closingDate: string;
      total: number;
      paid: number;
    }
  >();
  for (const row of rows) {
    const item = grouped.get(row.statement.id) ?? {
      id: row.statement.id,
      accountId: row.statement.accountId,
      accountName: row.accountName,
      referenceMonth: row.statement.referenceMonth,
      dueDate: row.statement.dueDate,
      closingDate: row.statement.closingDate,
      total: 0,
      paid: 0,
    };
    if (row.kind === "expense") item.total += row.amount ?? 0;
    if (row.kind === "refund") item.total -= row.amount ?? 0;
    if (row.kind === "transfer_in") item.paid += row.amount ?? 0;
    grouped.set(item.id, item);
  }
  const unpaid = [...grouped.values()].filter(
    (item) =>
      item.total > item.paid &&
      statementStatus(today, item.closingDate, item.total, item.paid) !== "paid",
  );
  return selectDashboardStatements(unpaid, today);
}
