import { randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { civilToday } from "@/domain/dates/dates";
import { addMonths } from "@/domain/recurrences/recurrences";
import { adminDb as db } from "@/server/db";
import { accounts, categories, recurrences, transactions } from "@/server/db/schema";
import {
  confirmScheduledTransaction,
  createRecurrence,
  endRecurrence,
  extendRecurrenceHorizon,
  listRecurrences,
} from "@/server/recurrences";

const userA = `test_int_${randomUUID()}_a`;
const userB = `test_int_${randomUUID()}_b`;
beforeAll(async () => {
  assertDevelopmentDatabaseFromEnvFiles();
  await import("@/server/db");
});
afterAll(async () => {
  for (const userId of [userA, userB]) {
    await db.delete(transactions).where(eq(transactions.userId, userId));
    await db.delete(recurrences).where(eq(recurrences.userId, userId));
    await db.delete(categories).where(eq(categories.userId, userId));
    await db.delete(accounts).where(eq(accounts.userId, userId));
  }
});
it("materializa de forma idempotente e isola regras entre usuários", async () => {
  const [account] = await db
    .insert(accounts)
    .values({ userId: userA, name: "E2E recorrência", type: "checking" })
    .returning();
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "E2E recorrência", kind: "expense" })
    .returning();
  const result = await createRecurrence(userA, {
    accountId: account.id,
    categoryId: category.id,
    kind: "expense",
    amount: 1250,
    description: "E2E recorrência",
    frequency: "monthly",
    interval: 1,
    startDate: civilToday(new Date()),
    endDate: null,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.message);
  const cutoff = addMonths(civilToday(new Date()), 2);
  await db
    .delete(transactions)
    .where(
      and(
        eq(transactions.userId, userA),
        eq(transactions.seriesId, result.id),
        gt(transactions.date, cutoff),
      ),
    );
  await db
    .update(recurrences)
    .set({ materializedUntil: cutoff })
    .where(eq(recurrences.id, result.id));
  const before = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.userId, userA), eq(transactions.seriesId, result.id)));
  await extendRecurrenceHorizon(userA);
  const first = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.userId, userA), eq(transactions.seriesId, result.id)));
  expect(first.length).toBeGreaterThan(before.length);
  expect(
    first.some(
      (row) => row.date > cutoff && !before.some((old) => old.seriesIndex === row.seriesIndex),
    ),
  ).toBe(true);
  await extendRecurrenceHorizon(userA);
  const after = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.userId, userA), eq(transactions.seriesId, result.id)));
  expect(after.length).toBe(first.length);
  // Confirmação nunca usa data futura: pega um previsto futuro e confirma com a data de hoje.
  const today = civilToday(new Date());
  const target = after.find((item) => item.date > today)!;
  expect(target).toBeDefined();
  expect(await confirmScheduledTransaction(userB, target.id, 2000, today)).toBe(false);
  expect(await confirmScheduledTransaction(userA, target.id, 2000, target.date)).toBe(false);
  expect(await confirmScheduledTransaction(userA, target.id, 2000, today)).toBe(true);
  expect(await confirmScheduledTransaction(userA, target.id, 3000, today)).toBe(false);
  const [confirmed] = await db.select().from(transactions).where(eq(transactions.id, target.id));
  expect(confirmed).toMatchObject({ status: "posted", amount: 2000, date: today });
  expect(new Set(after.map((row) => row.seriesIndex)).size).toBe(after.length);
  expect(await listRecurrences(userB)).toEqual([]);
  expect(await endRecurrence(userB, result.id)).toBe(false);
  expect((await listRecurrences(userA))[0].endDate).toBeNull();
  expect(
    await createRecurrence(userB, {
      accountId: account.id,
      categoryId: category.id,
      kind: "expense",
      amount: 1250,
      description: "E2E indevida",
      frequency: "monthly",
      interval: 1,
      startDate: civilToday(new Date()),
      endDate: null,
    }),
  ).toMatchObject({ ok: false });
});
