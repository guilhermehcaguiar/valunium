import "server-only";
import { eq, sql } from "drizzle-orm";
import { withUser } from "@/server/db";
import {
  accounts,
  budgets,
  categories,
  categorizationRules,
  csvLayouts,
  goalMovements,
  goals,
  importBatches,
  importItems,
  notificationEvents,
  notificationPreferences,
  notifications,
  recurrences,
  statements,
  transactions,
} from "@/server/db/schema";

export async function deleteAllUserData(userId: string): Promise<void> {
  await withUser(userId, async (tx) => {
    // Importação primeiro: itens referenciam lotes, contas e categorias; regras referenciam categorias.
    await tx.delete(importItems).where(eq(importItems.userId, userId));
    await tx.delete(importBatches).where(eq(importBatches.userId, userId));
    await tx.delete(categorizationRules).where(eq(categorizationRules.userId, userId));
    await tx.delete(csvLayouts).where(eq(csvLayouts.userId, userId));
    await tx.delete(transactions).where(eq(transactions.userId, userId));
    await tx.delete(recurrences).where(eq(recurrences.userId, userId));
    await tx.delete(statements).where(eq(statements.userId, userId));
    await tx.delete(budgets).where(eq(budgets.userId, userId));
    await tx.delete(goalMovements).where(eq(goalMovements.userId, userId));
    await tx.delete(goals).where(eq(goals.userId, userId));
    await tx.delete(notifications).where(eq(notifications.userId, userId));
    await tx.delete(notificationPreferences).where(eq(notificationPreferences.userId, userId));
    await tx.delete(notificationEvents).where(eq(notificationEvents.userId, userId));
    await tx.delete(accounts).where(eq(accounts.userId, userId));
    await tx
      .update(categories)
      .set({ parentId: null, updatedAt: sql`${categories.updatedAt}` })
      .where(eq(categories.userId, userId));
    await tx.delete(categories).where(eq(categories.userId, userId));
  });
}
