import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { civilToday } from "@/domain/dates/dates";
import { adminDb as db } from "@/server/db";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { accounts, categories, recurrences, transactions } from "@/server/db/schema";
import { createRecurrence } from "@/server/recurrences";
import { changeRecurrenceSeries } from "@/server/series";

const userA = `test_int_${randomUUID()}_a`;
const userB = `test_int_${randomUUID()}_b`;
beforeAll(() => {
  assertDevelopmentDatabaseFromEnvFiles();
});
afterAll(async () => {
  for (const userId of [userA, userB]) {
    await db.delete(transactions).where(eq(transactions.userId, userId));
    await db.delete(recurrences).where(eq(recurrences.userId, userId));
    await db.delete(categories).where(eq(categories.userId, userId));
    await db.delete(accounts).where(eq(accounts.userId, userId));
  }
});

it("isola a série de outro usuário e protege efetivados", async () => {
  const [account] = await db
    .insert(accounts)
    .values({ userId: userA, name: "Série", type: "checking" })
    .returning();
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Série", kind: "expense" })
    .returning();
  const created = await createRecurrence(userA, {
    accountId: account.id,
    categoryId: category.id,
    kind: "expense",
    amount: 1000,
    description: "Série",
    frequency: "monthly",
    interval: 1,
    startDate: civilToday(new Date()),
    endDate: null,
  });
  if (!created.ok) throw new Error(created.message);
  const filter = and(eq(transactions.userId, userA), eq(transactions.seriesId, created.id));
  const before = await db
    .select()
    .from(transactions)
    .where(filter)
    .orderBy(transactions.seriesIndex);
  expect(before.length).toBeGreaterThan(2);
  expect(
    await changeRecurrenceSeries(userB, before[0].id, "all", true, { operation: "delete" }),
  ).toBe(false);
  expect(
    await changeRecurrenceSeries(userB, before[0].id, "all", true, {
      operation: "edit",
      amount: 2000,
      description: "Inválido",
    }),
  ).toBe(false);
  expect(
    await db.select().from(transactions).where(filter).orderBy(transactions.seriesIndex),
  ).toEqual(before);
  const [rule] = await db.select().from(recurrences).where(eq(recurrences.id, created.id));
  expect(rule).toMatchObject({ amount: 1000, description: "Série", endDate: null });
  await db.update(transactions).set({ status: "posted" }).where(eq(transactions.id, before[1].id));
  expect(
    await changeRecurrenceSeries(userA, before[1].id, "this_and_following", false, {
      operation: "edit",
      amount: 2000,
      description: "Nova",
    }),
  ).toBe(true);
  const after = await db
    .select()
    .from(transactions)
    .where(filter)
    .orderBy(transactions.seriesIndex);
  expect(after[0].amount).toBe(1000);
  expect(after[1].amount).toBe(1000);
  expect(after[2].amount).toBe(2000);
  expect(
    (await db.select().from(recurrences).where(eq(recurrences.id, created.id)))[0].amount,
  ).toBe(2000);
  expect(
    await changeRecurrenceSeries(userA, before[1].id, "all", false, { operation: "delete" }),
  ).toBe(true);
  expect(await db.select().from(transactions).where(filter)).toMatchObject([
    { id: before[1].id, status: "posted" },
  ]);
});
