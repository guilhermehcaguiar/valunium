import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { adminDb as db } from "@/server/db";
import {
  accounts,
  categories,
  categorizationRules,
  importBatches,
  transactions,
} from "@/server/db/schema";
import { confirmImport, createImport, getImport } from "./imports";
const user = `test_int_${randomUUID()}`,
  other = `test_int_${randomUUID()}`;
beforeAll(() => assertDevelopmentDatabaseFromEnvFiles());
afterAll(async () => {
  await db.delete(importBatches).where(eq(importBatches.userId, user));
  await db.delete(categorizationRules).where(eq(categorizationRules.userId, user));
  await db.delete(transactions).where(eq(transactions.userId, user));
  await db.delete(categories).where(eq(categories.userId, user));
  await db.delete(accounts).where(eq(accounts.userId, user));
});
it("isola lotes, confirma atomicamente e identifica duplicados", async () => {
  const [account] = await db
    .insert(accounts)
    .values({ userId: user, name: "E2E importação", type: "checking" })
    .returning();
  const [category] = await db
    .insert(categories)
    .values({ userId: user, name: "E2E importação", kind: "expense" })
    .returning();
  const row = {
    date: "2045-01-03",
    description: "E2E compra",
    amount: -1234,
    externalId: "E2E-fitid",
  };
  const id = await createImport(user, account.id, "ofx", [row]);
  expect(await getImport(other, id)).toBeNull();
  await expect(
    confirmImport(other, id, [{ id: randomUUID(), categoryId: category.id }], false, "2045-01-01"),
  ).rejects.toThrow();
  const batch = await getImport(user, id);
  await confirmImport(
    user,
    id,
    [{ id: batch!.items[0].id, categoryId: category.id }],
    false,
    "2045-01-01",
  );
  const next = await createImport(user, account.id, "ofx", [row]);
  const duplicate = await getImport(user, next);
  expect(duplicate?.items[0].duplicate).toBe(true);
  await expect(
    confirmImport(
      user,
      next,
      [{ id: duplicate!.items[0].id, categoryId: category.id }],
      false,
      "2045-01-01",
    ),
  ).rejects.toThrow();
  expect(await getImport(user, next)).not.toBeNull();
});
it("reverte o lote ao falhar e aprende a categoria corrigida", async () => {
  const [account] = await db
    .insert(accounts)
    .values({ userId: user, name: "E2E aprendizado", type: "checking" })
    .returning();
  const [first, second] = await db
    .insert(categories)
    .values([
      { userId: user, name: "E2E primeira", kind: "expense" },
      { userId: user, name: "E2E segunda", kind: "expense" },
    ])
    .returning();
  const rows = [
    { date: "2045-03-01", description: "E2E regra", amount: -111, externalId: "E2E-rule-1" },
    { date: "2045-03-02", description: "E2E outra", amount: -222, externalId: "E2E-rule-2" },
  ];
  const batchId = await createImport(user, account.id, "ofx", rows);
  const batch = (await getImport(user, batchId))!;
  const changed = batch.items[0].suggestedCategoryId === first.id ? second.id : first.id;
  await expect(
    confirmImport(
      user,
      batchId,
      [
        { id: batch.items[0].id, categoryId: changed },
        { id: batch.items[1].id, categoryId: randomUUID() },
      ],
      false,
      "2045-01-01",
    ),
  ).rejects.toThrow();
  expect(
    await db.select().from(transactions).where(eq(transactions.accountId, account.id)),
  ).toHaveLength(0);
  await confirmImport(
    user,
    batchId,
    [{ id: batch.items[0].id, categoryId: changed }],
    false,
    "2045-01-01",
  );
  const next = await createImport(user, account.id, "ofx", [
    { ...rows[0], date: "2045-03-03", externalId: "E2E-rule-3" },
  ]);
  expect((await getImport(user, next))!.items[0].suggestedCategoryId).toBe(changed);
});
