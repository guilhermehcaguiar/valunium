import "server-only";
import { cache } from "react";
import { and, desc, eq, isNull } from "drizzle-orm";
import { budgetThresholds } from "@/domain/budgets/budgets";
import { civilToday, referenceMonth } from "@/domain/dates/dates";
import { notificationKey } from "@/domain/notifications/notifications";
import { listBudgets } from "@/server/budgets";
import { asUser } from "@/server/db";
import { notificationEvents, notificationPreferences, notifications } from "@/server/db/schema";
import { listScheduledTransactions } from "@/server/recurrences";
import { listUnpaidStatements } from "@/server/statements";

async function evaluateNotificationsOnce(userId: string) {
  const today = civilToday(new Date());
  const month = referenceMonth(today);
  const end = new Date(`${today}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 3);
  const cutoff = end.toISOString().slice(0, 10);
  const [budgets, scheduled, statements, preferences] = await Promise.all([
    listBudgets(userId, month),
    listScheduledTransactions(userId),
    listUnpaidStatements(userId, today),
    listNotificationPreferences(userId),
  ]);
  const events: (typeof notifications.$inferInsert)[] = [];
  for (const budget of budgets)
    if (budget.limit && budget.progress)
      for (const threshold of budgetThresholds(budget.progress.spent, budget.limit))
        events.push({
          userId,
          eventKey: notificationKey("budget", budget.category.id, month, String(threshold)),
          type: "budget.threshold_reached",
          title: `${budget.category.name}: orçamento atingiu ${threshold}%`,
          href: `/orcamentos?mes=${month}`,
          priority: threshold === 100 ? 100 : 60,
        });
  for (const item of scheduled)
    if (item.date < today)
      events.push({
        userId,
        eventKey: notificationKey("scheduled", item.id, item.date, "overdue"),
        type: "scheduled.overdue",
        title: `Previsto em atraso: ${item.description}`,
        href: "/lancamentos?status=scheduled",
        priority: 80,
      });
  for (const item of statements) {
    for (const [kind, date] of [
      ["closing", item.closingDate],
      ["due", item.dueDate],
    ] as const)
      if (date >= today && date <= cutoff)
        events.push({
          userId,
          eventKey: notificationKey("statement", item.id, item.referenceMonth, kind),
          type: `statement.${kind}_soon`,
          title: `${item.accountName}: fatura ${kind === "closing" ? "fecha" : "vence"} em breve`,
          href: `/faturas?conta=${item.accountId}&mes=${item.referenceMonth}`,
          priority: kind === "due" ? 90 : 70,
        });
  }
  if (events.length) {
    await asUser(userId, (db) =>
      db
        .insert(notificationEvents)
        .values(events.map((event) => ({ userId, eventKey: event.eventKey, type: event.type })))
        .onConflictDoNothing(),
    );
  }
  const enabled = events.filter(
    (event) => !preferences.some((p) => p.type === event.type && p.enabled === 0),
  );
  if (enabled.length)
    await asUser(userId, (db) => db.insert(notifications).values(enabled).onConflictDoNothing());
}
export async function listNotificationPreferences(userId: string) {
  return asUser(userId, (db) =>
    db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, userId)),
  );
}
export async function setNotificationPreference(userId: string, type: string, enabled: boolean) {
  await asUser(userId, (db) =>
    db
      .insert(notificationPreferences)
      .values({ userId, type, enabled: enabled ? 1 : 0 })
      .onConflictDoUpdate({
        target: [
          notificationPreferences.userId,
          notificationPreferences.type,
          notificationPreferences.channel,
        ],
        set: { enabled: enabled ? 1 : 0 },
      }),
  );
}
/**
 * Avalia as regras de alerta uma única vez por requisição: layout, página e os dois sinos
 * (sidebar e header mobile) chamam esta função, e cada execução lê e grava no banco.
 */
export const evaluateNotifications = cache(evaluateNotificationsOnce);

export const listNotifications = cache(async (userId: string) =>
  asUser(userId, (db) =>
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.priority), desc(notifications.createdAt)),
  ),
);
export async function markRead(userId: string, id?: string) {
  await asUser(userId, (db) =>
    db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.userId, userId),
          isNull(notifications.readAt),
          id ? eq(notifications.id, id) : undefined,
        ),
      ),
  );
}
