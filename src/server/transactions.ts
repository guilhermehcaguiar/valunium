import "server-only";
import { alias } from "drizzle-orm/pg-core";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import {
  planInstallments,
  requiresClosedStatementConfirmation,
  statementDates,
  statementMonth,
} from "@/domain/cards/cards";
import { civilToday } from "@/domain/dates/dates";
import { money, type Currency } from "@/domain/money/money";
import { createTransferEntries } from "@/domain/transfers/transfers";
import { type Tx, asUser, withUser } from "@/server/db";
import { accounts, categories, recurrences, statements, transactions } from "@/server/db/schema";

const manualKinds = ["income", "expense", "refund"] as const;
export type TransactionKind = (typeof manualKinds)[number];
export type TransferInput = {
  sourceAccountId: string;
  destinationAccountId: string;
  statementId?: string | null;
  confirmClosedStatement?: boolean;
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
  installments?: number;
  confirmClosedStatement?: boolean;
};

export async function listTransactionsByMonth(
  userId: string,
  month: string,
  filters: { kind?: TransactionKind } = {},
) {
  const parent = alias(categories, "parent_category");
  const rows = await asUser(userId, (db) =>
    db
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
        isInstallment: sql<boolean>`not exists (select 1 from recurrences where ${recurrences.id} = ${transactions.seriesId} and ${recurrences.userId} = ${userId}) and ${transactions.seriesId} is not null`,
        statementId: transactions.statementId,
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
        transferStatementId: sql<
          string | null
        >`(select transfer_in.statement_id from transactions transfer_in where transfer_in.transfer_group_id = ${transactions.transferGroupId} and transfer_in.user_id = ${userId} and transfer_in.kind = 'transfer_in' limit 1)`,
        transferNotes: sql<
          string | null
        >`(select transfer_out.notes from transactions transfer_out where transfer_out.transfer_group_id = ${transactions.transferGroupId} and transfer_out.kind = 'transfer_out' limit 1)`,
      })
      .from(transactions)
      .innerJoin(
        accounts,
        and(eq(accounts.id, transactions.accountId), eq(accounts.userId, userId)),
      )
      .leftJoin(
        categories,
        and(eq(categories.id, transactions.categoryId), eq(categories.userId, userId)),
      )
      .leftJoin(parent, and(eq(parent.id, categories.parentId), eq(parent.userId, userId)))
      .where(
        and(
          eq(transactions.userId, userId),
          sql`coalesce(${transactions.referenceMonth}, substring(${transactions.date}::text, 1, 7)) = ${month}`,
          filters.kind === "expense"
            ? inArray(transactions.kind, ["expense", "refund"])
            : filters.kind
              ? eq(transactions.kind, filters.kind)
              : undefined,
        ),
      )
      .orderBy(desc(transactions.date), desc(transactions.createdAt), desc(transactions.id)),
  );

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

type CardTx = Tx;

export async function getOrCreatePurchaseStatement(
  tx: CardTx,
  userId: string,
  account: { id: string; closingDay: number; dueDay: number },
  date: string,
  today: string,
  confirmed: boolean,
): Promise<string | null> {
  const month = statementMonth(date, account.closingDay);
  const dates = statementDates(month, account.closingDay, account.dueDay);
  const [existing] = await tx
    .select()
    .from(statements)
    .where(
      and(
        eq(statements.userId, userId),
        eq(statements.accountId, account.id),
        eq(statements.referenceMonth, month),
      ),
    )
    .for("update");
  const closingDate =
    existing && existing.closingDate <= today ? existing.closingDate : dates.closingDate;
  if (!confirmed && requiresClosedStatementConfirmation(today, [closingDate])) return null;
  const [statement] = await tx
    .insert(statements)
    .values({ userId, accountId: account.id, referenceMonth: month, ...dates })
    .onConflictDoUpdate({
      target: [statements.accountId, statements.referenceMonth],
      set: {
        closingDate: sql`case when ${statements.closingDate} > ${today} then ${dates.closingDate} else ${statements.closingDate} end`,
        dueDate: sql`case when ${statements.closingDate} > ${today} then ${dates.dueDate} else ${statements.dueDate} end`,
      },
    })
    .returning({ id: statements.id });
  return statement.id;
}

async function saveTransaction(
  userId: string,
  input: TransactionInput,
  id?: string,
): Promise<WriteResult> {
  return withUser(userId, async (tx) => {
    // Leia a conta anterior sem bloquear e adquira todas as contas em ordem estável.
    const [snapshot] = id
      ? await tx
          .select({ accountId: transactions.accountId })
          .from(transactions)
          .where(manualTransaction(userId, id))
      : [];
    if (id && !snapshot) return { ok: false, message: "Lançamento não encontrado." };
    await tx
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          inArray(accounts.id, [
            ...new Set([input.accountId, ...(snapshot ? [snapshot.accountId] : [])]),
          ]),
        ),
      )
      .orderBy(asc(accounts.id))
      .for("update");
    const [existing] = id
      ? await tx.select().from(transactions).where(manualTransaction(userId, id)).for("update")
      : [];
    if (id && (!existing || existing.accountId !== snapshot?.accountId))
      return { ok: false, message: "Lançamento alterado; tente novamente." };

    const [account] = await tx
      .select({
        id: accounts.id,
        archivedAt: accounts.archivedAt,
        type: accounts.type,
        closingDay: accounts.closingDay,
        dueDay: accounts.dueDay,
        creditLimit: accounts.creditLimit,
      })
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
          eq(categories.kind, input.kind === "refund" ? "expense" : input.kind),
        ),
      )
      .for("share");
    if (!category || (category.archivedAt && category.id !== existing?.categoryId)) {
      return { ok: false, message: "Escolha uma categoria disponível para este tipo." };
    }

    const count = input.installments ?? 1;
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 24 ||
      (count > 1 &&
        (id ||
          input.kind !== "expense" ||
          account.type !== "credit_card" ||
          !account.closingDay ||
          !account.dueDay ||
          input.amount < count))
    )
      return { ok: false, message: "Parcelamento inválido para esta conta ou valor." };
    if (input.kind === "refund" && account.type !== "credit_card")
      return { ok: false, message: "Estornos exigem uma conta cartão." };
    const today = civilToday(new Date());
    const preserveStatement =
      !!existing &&
      existing.accountId === input.accountId &&
      existing.date === input.date &&
      existing.kind === input.kind;
    const isCard =
      (input.kind === "expense" || input.kind === "refund") &&
      account.type === "credit_card" &&
      account.closingDay &&
      account.dueDay &&
      account.creditLimit;
    const plan =
      isCard && !preserveStatement
        ? planInstallments(input.date, count, account.closingDay!, money(input.amount))
        : [];
    const months = plan.map((part) => part.statementMonth);
    const locked =
      existing?.statementId || months.length
        ? await tx
            .select()
            .from(statements)
            .where(
              and(
                eq(statements.userId, userId),
                or(
                  existing?.statementId ? eq(statements.id, existing.statementId) : undefined,
                  months.length
                    ? and(
                        eq(statements.accountId, account.id),
                        inArray(statements.referenceMonth, months),
                      )
                    : undefined,
                ),
              ),
            )
            .orderBy(asc(statements.id))
            .for("update")
        : [];
    const closingDates: string[] = [];
    const previous = locked.find((item) => item.id === existing?.statementId);
    if (previous) closingDates.push(previous.closingDate);
    for (const part of plan) {
      const current = locked.find(
        (item) => item.accountId === account.id && item.referenceMonth === part.statementMonth,
      );
      const proposed = statementDates(
        part.statementMonth,
        account.closingDay!,
        account.dueDay!,
      ).closingDate;
      closingDates.push(current && current.closingDate <= today ? current.closingDate : proposed);
    }
    if (
      input.confirmClosedStatement !== true &&
      requiresClosedStatementConfirmation(today, closingDates)
    )
      return { ok: false, message: "Confirmo alterar uma fatura fechada: marque a confirmação." };
    const fields = {
      kind: input.kind,
      accountId: input.accountId,
      categoryId: input.categoryId,
      date: input.date,
      amount: input.amount,
      description: input.description,
      notes: input.notes,
    };
    if (count > 1 && account.closingDay && account.dueDay) {
      let plan;
      try {
        plan = planInstallments(input.date, count, account.closingDay, money(input.amount));
      } catch {
        return { ok: false, message: "Data ou valor inválido para o parcelamento." };
      }
      const seriesId = crypto.randomUUID();
      for (const [index, part] of plan.entries()) {
        const dates = statementDates(part.statementMonth, account.closingDay, account.dueDay);
        const today = civilToday(new Date());
        const [statement] = await tx
          .insert(statements)
          .values({ userId, accountId: account.id, referenceMonth: part.statementMonth, ...dates })
          .onConflictDoUpdate({
            target: [statements.accountId, statements.referenceMonth],
            set: {
              closingDate: sql`case when ${statements.closingDate} > ${today} then ${dates.closingDate} else ${statements.closingDate} end`,
              dueDate: sql`case when ${statements.closingDate} > ${today} then ${dates.dueDate} else ${statements.dueDate} end`,
            },
          })
          .returning({ id: statements.id });
        await tx.insert(transactions).values({
          ...fields,
          userId,
          status: "posted",
          currency: "BRL",
          date: part.date,
          amount: part.amount.amount,
          referenceMonth: part.referenceMonth,
          statementId: statement.id,
          seriesId,
          seriesIndex: index + 1,
          description: `${input.description} (${index + 1}/${count})`,
        });
      }
      return { ok: true };
    }
    let statementId: string | null = preserveStatement ? existing!.statementId : null;
    let referenceMonth: string | null = preserveStatement ? existing!.referenceMonth : null;
    if (
      !preserveStatement &&
      (input.kind === "expense" || input.kind === "refund") &&
      account.type === "credit_card" &&
      account.closingDay &&
      account.dueDay &&
      account.creditLimit
    ) {
      statementId = await getOrCreatePurchaseStatement(
        tx,
        userId,
        { id: account.id, closingDay: account.closingDay, dueDay: account.dueDay },
        input.date,
        today,
        input.confirmClosedStatement === true,
      );
      if (!statementId)
        return { ok: false, message: "Confirmo alterar uma fatura fechada: marque a confirmação." };
      referenceMonth = input.date.slice(0, 7);
    }
    if (id) {
      await tx
        .update(transactions)
        .set({ ...fields, statementId, referenceMonth })
        .where(manualTransaction(userId, id));
    } else {
      await tx.insert(transactions).values({
        ...fields,
        userId,
        status: "posted",
        currency: "BRL",
        statementId,
        referenceMonth,
      });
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

export async function deleteTransaction(
  userId: string,
  id: string,
  confirmClosedStatement = false,
) {
  return withUser(userId, async (tx) => {
    const [entry] = await tx
      .select()
      .from(transactions)
      .where(manualTransaction(userId, id))
      .for("update");
    if (!entry) return false;
    if (entry.statementId) {
      const [statement] = await tx
        .select({ closingDate: statements.closingDate })
        .from(statements)
        .where(and(eq(statements.id, entry.statementId), eq(statements.userId, userId)))
        .for("update");
      if (
        statement &&
        !confirmClosedStatement &&
        requiresClosedStatementConfirmation(civilToday(new Date()), [statement.closingDate])
      )
        return false;
    }
    const rows = await tx
      .delete(transactions)
      .where(manualTransaction(userId, id))
      .returning({ id: transactions.id });
    return rows.length > 0;
  });
}

async function saveTransfer(
  userId: string,
  input: TransferInput,
  id?: string,
): Promise<WriteResult> {
  return withUser(userId, async (tx) => {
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

    const existingStatementId = group.find((entry) => entry.statementId)?.statementId;
    if (id && (input.statementId ?? null) !== (existingStatementId ?? null))
      return { ok: false, message: "Pagamento inválido." };
    const accountIds = [input.sourceAccountId, input.destinationAccountId];
    const ownedAccounts = await tx
      .select({
        id: accounts.id,
        currency: accounts.currency,
        archivedAt: accounts.archivedAt,
        type: accounts.type,
      })
      .from(accounts)
      .where(and(inArray(accounts.id, accountIds), eq(accounts.userId, userId)))
      .for("share");
    if (
      ownedAccounts.length !== 2 ||
      ownedAccounts.some(
        (account) =>
          account.archivedAt &&
          !(input.statementId && account.id === input.destinationAccountId) &&
          ![existing?.accountId, otherSide?.accountId].includes(account.id),
      )
    ) {
      return { ok: false, message: "Escolha duas contas disponíveis." };
    }
    const source = ownedAccounts.find(({ id: accountId }) => accountId === input.sourceAccountId)!;
    const destination = ownedAccounts.find(
      ({ id: accountId }) => accountId === input.destinationAccountId,
    )!;
    if (input.statementId) {
      if (source.type === "credit_card" || destination.type !== "credit_card")
        return { ok: false, message: "Escolha uma conta de origem e um cartão de destino." };
      const [statement] = await tx
        .select({ id: statements.id, closingDate: statements.closingDate })
        .from(statements)
        .where(
          and(
            eq(statements.id, input.statementId),
            eq(statements.userId, userId),
            eq(statements.accountId, destination.id),
          ),
        )
        .for("update");
      if (!statement) return { ok: false, message: "Fatura não encontrada para este cartão." };
      if (
        input.confirmClosedStatement !== true &&
        requiresClosedStatementConfirmation(civilToday(new Date()), [statement.closingDate])
      )
        return { ok: false, message: "Confirmo alterar uma fatura fechada: marque a confirmação." };
      const entries = await tx
        .select({ kind: transactions.kind, amount: transactions.amount })
        .from(transactions)
        .where(and(eq(transactions.userId, userId), eq(transactions.statementId, statement.id)));
      const remaining = entries.reduce(
        (sum, entry) =>
          sum +
          (entry.kind === "expense"
            ? entry.amount
            : entry.kind === "refund" || entry.kind === "transfer_in"
              ? -entry.amount
              : 0),
        0,
      );
      const oldPayment =
        group.find((entry) => entry.kind === "transfer_in" && entry.statementId === statement.id)
          ?.amount ?? 0;
      if (input.amount > remaining + oldPayment)
        return { ok: false, message: "O pagamento supera o restante da fatura." };
    }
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
      statementId: entry.kind === "transfer_in" ? (input.statementId ?? null) : null,
    }));
    if (id) {
      await tx
        .update(transactions)
        .set(values[0])
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.id, pair[0].kind === existing!.kind ? existing!.id : otherSide!.id),
          ),
        );
      await tx
        .update(transactions)
        .set(values[1])
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.id, pair[1].kind === existing!.kind ? existing!.id : otherSide!.id),
          ),
        );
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

export async function deleteTransfer(userId: string, id: string, confirmClosedStatement = false) {
  return withUser(userId, async (tx) => {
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
      .select({ id: transactions.id, statementId: transactions.statementId })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.transferGroupId, entry.transferGroupId),
        ),
      )
      .for("update");
    if (pair.length !== 2) return false;
    const statementId = pair.find((item) => item.statementId)?.statementId;
    if (statementId) {
      const [statement] = await tx
        .select({ closingDate: statements.closingDate })
        .from(statements)
        .where(and(eq(statements.id, statementId), eq(statements.userId, userId)))
        .for("update");
      if (
        statement &&
        !confirmClosedStatement &&
        requiresClosedStatementConfirmation(civilToday(new Date()), [statement.closingDate])
      )
        return false;
    }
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
