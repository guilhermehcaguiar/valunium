import "server-only";
import { alias } from "drizzle-orm/pg-core";
import { and, between, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { monthRange } from "@/domain/dates/dates";
import { money, type Currency } from "@/domain/money/money";
import { createTransferEntries } from "@/domain/transfers/transfers";
import { db } from "@/server/db";
import { accounts, categories, transactions } from "@/server/db/schema";

const manualKinds = ["income", "expense"] as const;
export type TransactionKind = (typeof manualKinds)[number];
export type TransferInput = {
  sourceAccountId: string;
  destinationAccountId: string;
  date: string;
  amount: number;
  description: string;
  notes: string | null;
};

export type TransactionInput = {
  kind: TransactionKind;
  accountId: string;
  categoryId: string;
  date: string;
  amount: number;
  description: string;
  notes: string | null;
};

export async function listTransactionsByMonth(
  userId: string,
  month: string,
  filters: { kind?: TransactionKind } = {},
) {
  const { start, end } = monthRange(month);
  const parent = alias(categories, "parent_category");
  const rows = await db
    .select({
      id: transactions.id,
      kind: transactions.kind,
      status: transactions.status,
      amount: transactions.amount,
      currency: transactions.currency,
      date: transactions.date,
      description: transactions.description,
      notes: transactions.notes,
      accountId: transactions.accountId,
      accountName: accounts.name,
      categoryId: transactions.categoryId,
      categoryParentId: categories.parentId,
      categoryName: categories.name,
      parentId: parent.id,
      parentName: parent.name,
      seriesId: transactions.seriesId,
      transferGroupId: transactions.transferGroupId,
      transferSourceName: sql<
        string | null
      >`(select source_account.name from transactions transfer_source join accounts source_account on source_account.id = transfer_source.account_id where transfer_source.transfer_group_id = ${transactions.transferGroupId} and transfer_source.kind = 'transfer_out' limit 1)`,
      transferDestinationName: sql<
        string | null
      >`(select destination_account.name from transactions transfer_destination join accounts destination_account on destination_account.id = transfer_destination.account_id where transfer_destination.transfer_group_id = ${transactions.transferGroupId} and transfer_destination.kind = 'transfer_in' limit 1)`,
      transferSourceId: sql<
        string | null
      >`(select transfer_source.account_id from transactions transfer_source where transfer_source.transfer_group_id = ${transactions.transferGroupId} and transfer_source.kind = 'transfer_out' limit 1)`,
      transferDestinationId: sql<
        string | null
      >`(select transfer_destination.account_id from transactions transfer_destination where transfer_destination.transfer_group_id = ${transactions.transferGroupId} and transfer_destination.kind = 'transfer_in' limit 1)`,
      transferNotes: sql<
        string | null
      >`(select transfer_out.notes from transactions transfer_out where transfer_out.transfer_group_id = ${transactions.transferGroupId} and transfer_out.kind = 'transfer_out' limit 1)`,
    })
    .from(transactions)
    .innerJoin(accounts, and(eq(accounts.id, transactions.accountId), eq(accounts.userId, userId)))
    .leftJoin(
      categories,
      and(eq(categories.id, transactions.categoryId), eq(categories.userId, userId)),
    )
    .leftJoin(parent, and(eq(parent.id, categories.parentId), eq(parent.userId, userId)))
    .where(
      and(
        eq(transactions.userId, userId),
        between(transactions.date, start, end),
        filters.kind ? eq(transactions.kind, filters.kind) : undefined,
      ),
    )
    .orderBy(desc(transactions.date), desc(transactions.createdAt), desc(transactions.id));

  const visibleRows = rows.filter((row) => !row.transferGroupId || row.kind === "transfer_out");
  return visibleRows.map(({ currency, ...row }) => ({
    ...row,
    notes: row.transferNotes ?? row.notes,
    amount: money(row.amount, currency as Currency),
  }));
}

export type TransactionRow = Awaited<ReturnType<typeof listTransactionsByMonth>>[number];

function manualTransaction(userId: string, id: string) {
  return and(
    eq(transactions.id, id),
    eq(transactions.userId, userId),
    eq(transactions.status, "posted"),
    inArray(transactions.kind, manualKinds),
    isNull(transactions.seriesId),
    isNull(transactions.transferGroupId),
  );
}

type WriteResult = { ok: true } | { ok: false; message: string };

async function saveTransaction(
  userId: string,
  input: TransactionInput,
  id?: string,
): Promise<WriteResult> {
  return db.transaction(async (tx) => {
    const [existing] = id
      ? await tx.select().from(transactions).where(manualTransaction(userId, id)).for("update")
      : [];
    if (id && !existing) return { ok: false, message: "Lançamento não encontrado." };

    const [account] = await tx
      .select({ id: accounts.id, archivedAt: accounts.archivedAt })
      .from(accounts)
      .where(
        and(
          eq(accounts.id, input.accountId),
          eq(accounts.userId, userId),
          eq(accounts.currency, "BRL"),
        ),
      )
      .for("share");
    if (!account || (account.archivedAt && account.id !== existing?.accountId)) {
      return { ok: false, message: "Escolha uma conta disponível." };
    }

    const [category] = await tx
      .select({ id: categories.id, archivedAt: categories.archivedAt })
      .from(categories)
      .where(
        and(
          eq(categories.id, input.categoryId),
          eq(categories.userId, userId),
          eq(categories.kind, input.kind),
        ),
      )
      .for("share");
    if (!category || (category.archivedAt && category.id !== existing?.categoryId)) {
      return { ok: false, message: "Escolha uma categoria disponível para este tipo." };
    }

    if (id) {
      await tx.update(transactions).set(input).where(manualTransaction(userId, id));
    } else {
      await tx.insert(transactions).values({ ...input, userId, status: "posted", currency: "BRL" });
    }
    return { ok: true };
  });
}

export function createTransaction(userId: string, input: TransactionInput) {
  return saveTransaction(userId, input);
}

export function updateTransaction(userId: string, id: string, input: TransactionInput) {
  return saveTransaction(userId, input, id);
}

export async function deleteTransaction(userId: string, id: string) {
  const rows = await db
    .delete(transactions)
    .where(manualTransaction(userId, id))
    .returning({ id: transactions.id });
  return rows.length > 0;
}

async function saveTransfer(
  userId: string,
  input: TransferInput,
  id?: string,
): Promise<WriteResult> {
  return db.transaction(async (tx) => {
    const [existing] = id
      ? await tx
          .select()
          .from(transactions)
          .where(
            and(
              eq(transactions.id, id),
              eq(transactions.userId, userId),
              isNull(transactions.seriesId),
              eq(transactions.status, "posted"),
              inArray(transactions.kind, ["transfer_in", "transfer_out"]),
            ),
          )
          .for("update")
      : [];
    if (id && !existing?.transferGroupId)
      return { ok: false, message: "Transferência não encontrada." };

    const group = id
      ? await tx
          .select()
          .from(transactions)
          .where(
            and(
              eq(transactions.transferGroupId, existing!.transferGroupId!),
              eq(transactions.userId, userId),
            ),
          )
          .for("update")
      : [];
    const otherSide = group?.find((entry) => entry.id !== existing?.id);
    if (id && (group?.length !== 2 || !otherSide || otherSide.kind === existing?.kind)) {
      return { ok: false, message: "Transferência incompleta; nenhuma alteração foi feita." };
    }

    const accountIds = [input.sourceAccountId, input.destinationAccountId];
    const ownedAccounts = await tx
      .select({ id: accounts.id, currency: accounts.currency, archivedAt: accounts.archivedAt })
      .from(accounts)
      .where(and(inArray(accounts.id, accountIds), eq(accounts.userId, userId)))
      .for("share");
    if (
      ownedAccounts.length !== 2 ||
      ownedAccounts.some(
        (account) =>
          account.archivedAt && ![existing?.accountId, otherSide?.accountId].includes(account.id),
      )
    ) {
      return { ok: false, message: "Escolha duas contas disponíveis." };
    }
    const source = ownedAccounts.find(({ id: accountId }) => accountId === input.sourceAccountId)!;
    const destination = ownedAccounts.find(
      ({ id: accountId }) => accountId === input.destinationAccountId,
    )!;
    let pair;
    try {
      pair = createTransferEntries({
        source: { id: source.id, currency: source.currency as Currency },
        destination: { id: destination.id, currency: destination.currency as Currency },
        amount: money(input.amount, source.currency as Currency),
        date: input.date,
        description: input.description,
      });
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Transferência inválida.",
      };
    }
    // Um único grupo para os dois lados: é o que liga o par.
    const transferGroupId = existing?.transferGroupId ?? crypto.randomUUID();
    const values = pair.map((entry) => ({
      ...entry,
      amount: entry.amount.amount,
      userId,
      status: "posted" as const,
      currency: source.currency,
      notes: input.notes,
      transferGroupId,
    }));
    if (id) {
      await tx
        .update(transactions)
        .set(values[0])
        .where(eq(transactions.id, pair[0].kind === existing!.kind ? existing!.id : otherSide!.id));
      await tx
        .update(transactions)
        .set(values[1])
        .where(eq(transactions.id, pair[1].kind === existing!.kind ? existing!.id : otherSide!.id));
    } else {
      await tx.insert(transactions).values(values);
    }
    return { ok: true };
  });
}

export function createTransfer(userId: string, input: TransferInput) {
  return saveTransfer(userId, input);
}

export function updateTransfer(userId: string, id: string, input: TransferInput) {
  return saveTransfer(userId, input, id);
}

export async function deleteTransfer(userId: string, id: string) {
  return db.transaction(async (tx) => {
    const [entry] = await tx
      .select({ transferGroupId: transactions.transferGroupId })
      .from(transactions)
      .where(
        and(
          eq(transactions.id, id),
          eq(transactions.userId, userId),
          inArray(transactions.kind, ["transfer_in", "transfer_out"]),
          isNull(transactions.seriesId),
        ),
      )
      .for("update");
    if (!entry?.transferGroupId) return false;
    const pair = await tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.transferGroupId, entry.transferGroupId),
        ),
      )
      .for("update");
    if (pair.length !== 2) return false;
    await tx
      .delete(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.transferGroupId, entry.transferGroupId),
        ),
      );
    return true;
  });
}
