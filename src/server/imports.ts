import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { dedupeKey, isDuplicate, matchRule, normalizeDescription } from "@/domain/import/rules";
import type { ImportRow } from "@/domain/import/ofx";
import type { CsvMapping } from "@/domain/import/csv";
import { asUser, withUser } from "@/server/db";
import {
  accounts,
  categories,
  categorizationRules,
  csvLayouts,
  importBatches,
  importItems,
  transactions,
} from "@/server/db/schema";
import { getOrCreatePurchaseStatement } from "@/server/transactions";

export async function importOptions(userId: string) {
  const [accountList, categoryList, layouts, batches] = await Promise.all([
    asUser(userId, (db) =>
      db
        .select()
        .from(accounts)
        .where(
          and(
            eq(accounts.userId, userId),
            isNull(accounts.archivedAt),
            eq(accounts.currency, "BRL"),
          ),
        ),
    ),
    asUser(userId, (db) =>
      db
        .select()
        .from(categories)
        .where(and(eq(categories.userId, userId), isNull(categories.archivedAt))),
    ),
    asUser(userId, (db) => db.select().from(csvLayouts).where(eq(csvLayouts.userId, userId))),
    asUser(userId, (db) => db.select().from(importBatches).where(eq(importBatches.userId, userId))),
  ]);
  return { accounts: accountList, categories: categoryList, layouts, batches };
}

export async function getLayout(userId: string, id: string) {
  const [layout] = await asUser(userId, (db) =>
    db
      .select()
      .from(csvLayouts)
      .where(and(eq(csvLayouts.userId, userId), eq(csvLayouts.id, id))),
  );
  return layout;
}

export async function createImport(
  userId: string,
  accountId: string,
  format: "ofx" | "csv",
  rows: ImportRow[],
  layout?: { name: string; mapping: CsvMapping },
) {
  if (!rows.length || rows.length > 2000)
    throw new Error("O arquivo deve conter entre 1 e 2000 lançamentos.");
  return withUser(userId, async (tx) => {
    const [account] = await tx
      .select()
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          eq(accounts.id, accountId),
          isNull(accounts.archivedAt),
          eq(accounts.currency, "BRL"),
        ),
      )
      .for("update");
    if (!account || (format === "csv") !== (account.type === "credit_card"))
      throw new Error("Selecione uma conta compatível com o arquivo.");
    const [rules, available] = await Promise.all([
      tx.select().from(categorizationRules).where(eq(categorizationRules.userId, userId)),
      tx
        .select()
        .from(categories)
        .where(and(eq(categories.userId, userId), isNull(categories.archivedAt))),
    ]);
    const [batch] = await tx
      .insert(importBatches)
      .values({ userId, accountId, format })
      .returning();
    await tx.insert(importItems).values(
      rows.map((row) => {
        const kind = row.amount < 0 || format === "csv" ? "expense" : "income";
        const matching = matchRule(row.description, rules);
        const category =
          available.find((c) => c.id === matching && c.kind === kind) ??
          // Sem regra: "Outros" do tipo (categoria padrão), para o usuário revisar.
          available.find((c) => c.kind === kind && !c.parentId && c.name === "Outros") ??
          available.find((c) => c.kind === kind && !c.parentId) ??
          available.find((c) => c.kind === kind);
        return {
          userId,
          batchId: batch.id,
          ...row,
          dedupeHash: dedupeKey(accountId, row.date, row.amount, row.description),
          suggestedCategoryId: category?.id ?? null,
        };
      }),
    );
    if (layout)
      await tx
        .insert(csvLayouts)
        .values({
          userId,
          name: layout.name,
          dateColumn: layout.mapping.date,
          descriptionColumn: layout.mapping.description,
          amountColumn: layout.mapping.amount,
        })
        .onConflictDoUpdate({
          target: [csvLayouts.userId, csvLayouts.name],
          set: {
            dateColumn: layout.mapping.date,
            descriptionColumn: layout.mapping.description,
            amountColumn: layout.mapping.amount,
          },
        });
    return batch.id;
  });
}

export async function getImport(userId: string, batchId: string) {
  const [batch] = await asUser(userId, (db) =>
    db
      .select()
      .from(importBatches)
      .where(and(eq(importBatches.userId, userId), eq(importBatches.id, batchId))),
  );
  if (!batch) return null;
  const [items, existing] = await Promise.all([
    asUser(userId, (db) =>
      db
        .select()
        .from(importItems)
        .where(and(eq(importItems.userId, userId), eq(importItems.batchId, batchId))),
    ),
    asUser(userId, (db) =>
      db
        .select()
        .from(transactions)
        .where(and(eq(transactions.userId, userId), eq(transactions.accountId, batch.accountId))),
    ),
  ]);
  const seen = existing.map((entry) => ({
    externalId: entry.externalId,
    hash:
      entry.dedupeHash ??
      dedupeKey(
        batch.accountId,
        entry.date,
        entry.kind === "expense" ? -entry.amount : entry.amount,
        entry.description,
      ),
  }));
  return {
    batch,
    items: items.map((item) => {
      const entry = { externalId: item.externalId, hash: item.dedupeHash };
      const duplicate = isDuplicate(entry, seen);
      seen.push(entry);
      return { ...item, duplicate };
    }),
  };
}

export async function discardImport(userId: string, batchId: string) {
  await asUser(userId, (db) =>
    db
      .delete(importBatches)
      .where(and(eq(importBatches.userId, userId), eq(importBatches.id, batchId))),
  );
}

export async function confirmImport(
  userId: string,
  batchId: string,
  selected: { id: string; categoryId: string }[],
  confirmClosed: boolean,
  today: string,
) {
  if (!selected.length || new Set(selected.map((s) => s.id)).size !== selected.length)
    throw new Error("Selecione lançamentos válidos.");
  await withUser(userId, async (tx) => {
    const [batch] = await tx
      .select()
      .from(importBatches)
      .where(and(eq(importBatches.id, batchId), eq(importBatches.userId, userId)))
      .for("update");
    if (!batch) throw new Error("Lote não encontrado.");
    const [account] = await tx
      .select()
      .from(accounts)
      .where(
        and(
          eq(accounts.id, batch.accountId),
          eq(accounts.userId, userId),
          isNull(accounts.archivedAt),
        ),
      )
      .for("update");
    if (!account) throw new Error("Conta indisponível.");
    const [items, available, existing] = await Promise.all([
      tx
        .select()
        .from(importItems)
        .where(and(eq(importItems.userId, userId), eq(importItems.batchId, batchId))),
      tx
        .select()
        .from(categories)
        .where(and(eq(categories.userId, userId), isNull(categories.archivedAt))),
      tx
        .select()
        .from(transactions)
        .where(and(eq(transactions.userId, userId), eq(transactions.accountId, batch.accountId))),
    ]);
    const seen = existing.map((e) => ({
      externalId: e.externalId,
      hash:
        e.dedupeHash ??
        dedupeKey(account.id, e.date, e.kind === "expense" ? -e.amount : e.amount, e.description),
    }));
    for (const choice of selected) {
      const item = items.find((i) => i.id === choice.id);
      if (!item) throw new Error("Item inválido.");
      if (isDuplicate({ externalId: item.externalId, hash: item.dedupeHash }, seen))
        throw new Error("Um lançamento selecionado já foi importado.");
      const kind =
        batch.format === "csv"
          ? item.amount < 0
            ? "expense"
            : "refund"
          : item.amount < 0
            ? "expense"
            : "income";
      const category = available.find(
        (c) => c.id === choice.categoryId && c.kind === (kind === "refund" ? "expense" : kind),
      );
      if (!category) throw new Error("Escolha uma categoria válida.");
      let statementId: string | null = null;
      if (batch.format === "csv") {
        if (
          account.type !== "credit_card" ||
          !account.closingDay ||
          !account.dueDay ||
          !account.creditLimit
        )
          throw new Error("Cartão inválido.");
        statementId = await getOrCreatePurchaseStatement(
          tx,
          userId,
          { id: account.id, closingDay: account.closingDay, dueDay: account.dueDay },
          item.date,
          today,
          confirmClosed,
        );
        if (!statementId) throw new Error("Confirme a alteração de fatura fechada.");
      }
      await tx.insert(transactions).values({
        userId,
        accountId: account.id,
        categoryId: category.id,
        statementId,
        referenceMonth: statementId ? item.date.slice(0, 7) : null,
        kind,
        status: "posted",
        amount: Math.abs(item.amount),
        date: item.date,
        description: item.description,
        externalId: item.externalId,
        dedupeHash: item.dedupeHash,
      });
      if (choice.categoryId !== item.suggestedCategoryId)
        await tx
          .insert(categorizationRules)
          .values({
            userId,
            pattern: normalizeDescription(item.description),
            categoryId: category.id,
          })
          .onConflictDoUpdate({
            target: [categorizationRules.userId, categorizationRules.pattern],
            set: { categoryId: category.id },
          });
      seen.push({ externalId: item.externalId, hash: item.dedupeHash });
    }
    await tx
      .delete(importBatches)
      .where(and(eq(importBatches.id, batchId), eq(importBatches.userId, userId)));
  });
}
