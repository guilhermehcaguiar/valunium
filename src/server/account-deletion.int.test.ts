import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { db } from "@/server/db";
import {
  accounts,
  categories,
  transactions,
  goals,
  goalMovements,
  budgets,
  statements,
  recurrences,
  notifications,
  notificationEvents,
  notificationPreferences,
  importBatches,
  importItems,
  categorizationRules,
  csvLayouts,
} from "@/server/db/schema";
import { deleteAllUserData } from "@/server/account-deletion";
import { exportAll } from "@/server/export";

const suffix = randomUUID();
const userA = `e2e-int-${suffix}-a`;
const userB = `e2e-int-${suffix}-b`;
beforeAll(() => {
  assertDevelopmentDatabaseFromEnvFiles();
});
afterAll(async () => {
  assertDevelopmentDatabaseFromEnvFiles();
  await deleteAllUserData(userA);
  await deleteAllUserData(userB);
});

async function seed(userId: string) {
  const [account] = await db
    .insert(accounts)
    .values({ userId, name: "E2E conta", type: "checking" })
    .returning();
  const [parent] = await db
    .insert(categories)
    .values({ userId, name: "E2E categoria", kind: "expense" })
    .returning();
  const [child] = await db
    .insert(categories)
    .values({ userId, name: "E2E subcategoria", kind: "expense", parentId: parent.id })
    .returning();
  const [statement] = await db
    .insert(statements)
    .values({
      userId,
      accountId: account.id,
      referenceMonth: "2026-01",
      closingDate: "2026-01-10",
      dueDate: "2026-01-20",
    })
    .returning();
  await db
    .insert(transactions)
    .values({
      userId,
      accountId: account.id,
      categoryId: child.id,
      statementId: statement.id,
      kind: "expense",
      amount: 123,
      date: "2026-01-01",
      description: "E2E",
    });
  await db
    .insert(recurrences)
    .values({
      userId,
      accountId: account.id,
      categoryId: child.id,
      kind: "expense",
      amount: 123,
      description: "E2E",
      frequency: "monthly",
      interval: 1,
      startDate: "2026-01-01",
      materializedUntil: "2026-12-01",
    });
  await db
    .insert(budgets)
    .values({ userId, categoryId: child.id, validFromMonth: "2026-01", amount: 123 });
  const [goal] = await db
    .insert(goals)
    .values({ userId, name: "E2E", target: 123, deadline: "2026-12-01" })
    .returning();
  await db.insert(goalMovements).values({ userId, goalId: goal.id, amount: 123 });
  await db
    .insert(notifications)
    .values({ userId, eventKey: "e2e", type: "e2e", title: "E2E", href: "/", priority: 1 });
  await db.insert(notificationPreferences).values({ userId, type: "e2e" });
  await db.insert(notificationEvents).values({ userId, eventKey: "e2e", type: "e2e" });
  const [batch] = await db
    .insert(importBatches)
    .values({ userId, accountId: account.id, format: "ofx" })
    .returning();
  await db.insert(importItems).values({
    userId,
    batchId: batch.id,
    date: "2026-01-02",
    description: "E2E importado",
    amount: -123,
    dedupeHash: `e2e-${userId}`,
    suggestedCategoryId: child.id,
  });
  await db.insert(categorizationRules).values({ userId, pattern: "e2e", categoryId: child.id });
  await db.insert(csvLayouts).values({
    userId,
    name: "E2E",
    dateColumn: "date",
    descriptionColumn: "title",
    amountColumn: "amount",
  });
}
it("remove todas as tabelas somente do usuário solicitado e é idempotente", async () => {
  await seed(userA);
  await seed(userB);
  const before = await exportAll(userB);
  expect(Object.values(before).every((rows) => rows.length > 0)).toBe(true);
  await deleteAllUserData(userA);
  await deleteAllUserData(userA);
  expect(Object.values(await exportAll(userA)).every((rows) => rows.length === 0)).toBe(true);
  expect(await exportAll(userB)).toEqual(before);
  expect(await db.select().from(accounts).where(eq(accounts.userId, userB))).toHaveLength(1);
});
