import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { listCategoryTree } from "@/server/categories";
import { asUser } from "@/server/db";
import { accounts } from "@/server/db/schema";

export async function listTransactionOptions(userId: string) {
  const [accountOptions, categoryOptions] = await Promise.all([
    asUser(userId, (db) =>
      db
        .select({ id: accounts.id, name: accounts.name })
        .from(accounts)
        .where(
          and(
            eq(accounts.userId, userId),
            eq(accounts.currency, "BRL"),
            isNull(accounts.archivedAt),
          ),
        )
        .orderBy(asc(accounts.name)),
    ),
    listCategoryTree(userId),
  ]);
  const allAccountOptions = await asUser(userId, (db) =>
    db
      .select({ id: accounts.id, name: accounts.name })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.currency, "BRL")))
      .orderBy(asc(accounts.name)),
  );
  return { accounts: accountOptions, allAccounts: allAccountOptions, categories: categoryOptions };
}
