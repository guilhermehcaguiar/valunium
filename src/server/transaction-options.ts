import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { listCategoryTree } from "@/server/categories";
import { db } from "@/server/db";
import { accounts } from "@/server/db/schema";

export async function listTransactionOptions(userId: string) {
  const [accountOptions, categoryOptions] = await Promise.all([
    db
      .select({ id: accounts.id, name: accounts.name })
      .from(accounts)
      .where(
        and(eq(accounts.userId, userId), eq(accounts.currency, "BRL"), isNull(accounts.archivedAt)),
      )
      .orderBy(asc(accounts.name)),
    listCategoryTree(userId),
  ]);
  return { accounts: accountOptions, categories: categoryOptions };
}
