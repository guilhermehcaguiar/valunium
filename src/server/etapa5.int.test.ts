import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { adminDb as db } from "@/server/db";
import {
  accounts,
  budgets,
  categories,
  goalMovements,
  goals,
  notificationEvents,
  notificationPreferences,
  notifications,
  transactions,
} from "@/server/db/schema";
import { listBudgets, saveBudget } from "@/server/budgets";
import { addGoalMovement, createGoal, listGoals } from "@/server/goals";
import {
  evaluateNotifications,
  listNotifications,
  markRead,
  setNotificationPreference,
} from "@/server/notifications";

const user = `test_int_${randomUUID()}`;
const other = `test_int_${randomUUID()}`;
beforeAll(() => assertDevelopmentDatabaseFromEnvFiles());
afterAll(async () => {
  await db.delete(notifications).where(eq(notifications.userId, user));
  await db.delete(notificationEvents).where(eq(notificationEvents.userId, user));
  await db.delete(notificationPreferences).where(eq(notificationPreferences.userId, user));
  await db.delete(goalMovements).where(eq(goalMovements.userId, user));
  await db.delete(goals).where(eq(goals.userId, user));
  await db.delete(budgets).where(eq(budgets.userId, user));
  await db.delete(transactions).where(eq(transactions.userId, user));
  await db.delete(categories).where(eq(categories.userId, user));
  await db.delete(accounts).where(eq(accounts.userId, user));
});
it("gera alerta de previsto em atraso uma única vez e respeita preferências", async () => {
  const [account] = await db
    .insert(accounts)
    .values({ userId: user, name: "E2E alerta", type: "checking" })
    .returning();
  const [category] = await db
    .insert(categories)
    .values({ userId: user, name: "E2E alerta", kind: "expense" })
    .returning();
  await db.insert(transactions).values({
    userId: user,
    accountId: account.id,
    categoryId: category.id,
    kind: "expense",
    status: "scheduled",
    amount: 100,
    date: "2000-01-01",
    description: "E2E previsto",
  });
  await setNotificationPreference(user, "scheduled.overdue", false);
  await evaluateNotifications(user);
  expect(
    (await listNotifications(user)).filter((n) => n.type === "scheduled.overdue"),
  ).toHaveLength(0);
  await setNotificationPreference(user, "scheduled.overdue", true);
  await evaluateNotifications(user);
  await evaluateNotifications(user);
  expect(
    (await listNotifications(user)).filter((n) => n.type === "scheduled.overdue"),
  ).toHaveLength(1);
});
it("preserva vigência e isola orçamentos por usuário", async () => {
  const [category] = await db
    .insert(categories)
    .values({ userId: user, name: "E2E orçamento", kind: "expense" })
    .returning();
  await saveBudget(user, category.id, "2044-01", 10000);
  await saveBudget(user, category.id, "2044-03", 20000);
  expect(
    (await listBudgets(user, "2044-02")).find((item) => item.category.id === category.id)?.limit,
  ).toBe(10000);
  expect(
    (await listBudgets(user, "2044-03")).find((item) => item.category.id === category.id)?.limit,
  ).toBe(20000);
  expect(await listBudgets(other, "2044-03")).toEqual([]);
  await expect(saveBudget(other, category.id, "2044-03", 1)).rejects.toThrow();
});
it("isola movimentos de metas e leitura de notificações", async () => {
  await createGoal(user, { name: "E2E meta", target: 50000, deadline: "2044-12-31" });
  const [goal] = await listGoals(user);
  expect(await addGoalMovement(user, goal.id, 2500)).toBeNull();
  // Outro usuário não enxerga a meta: nada é gravado.
  expect(await addGoalMovement(other, goal.id, 100)).toBe("Meta não encontrada.");
  // Retirada maior que o guardado é recusada.
  expect(await addGoalMovement(user, goal.id, -2501)).toBe(
    "A retirada é maior que o valor guardado.",
  );
  expect((await listGoals(user))[0].saved).toBe(2500);
  const [notification] = await db
    .insert(notifications)
    .values({
      userId: user,
      eventKey: "test",
      type: "test",
      title: "E2E alerta",
      href: "/painel",
      priority: 1,
    })
    .returning();
  await markRead(other, notification.id);
  expect(
    (await listNotifications(user)).find((item) => item.id === notification.id)?.readAt,
  ).toBeNull();
  await markRead(user, notification.id);
  expect(
    (await listNotifications(user)).find((item) => item.id === notification.id)?.readAt,
  ).not.toBeNull();
});
