"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isCivilDate, referenceMonth } from "@/domain/dates/dates";
import { parseBRL } from "@/domain/money/money";
import { requireUserId } from "@/server/auth";
import {
  createTransaction,
  createTransfer,
  deleteTransaction,
  deleteTransfer,
  updateTransaction,
  updateTransfer,
} from "@/server/transactions";

export type TransactionFormState = {
  ok: boolean;
  month?: string;
  errors?: Record<string, string>;
  message?: string;
};

const uuid = z.uuid({ error: "Selecione uma opção válida." });
const transactionForm = z.object({
  id: uuid.nullable(),
  kind: z.enum(["income", "expense", "refund", "transfer"], { error: "Escolha o tipo." }),
  installments: z.coerce.number().int().min(1).max(24),
  confirmClosedStatement: z.boolean(),
  accountId: uuid,
  destinationAccountId: uuid.nullable(),
  statementId: uuid.nullable(),
  categoryId: uuid.nullable(),
  amount: z
    .string()
    .max(32)
    .transform((value, ctx) => {
      try {
        const amount = parseBRL(value);
        if (Number.isSafeInteger(amount) && amount > 0) return amount;
      } catch {
        // A mensagem abaixo também cobre valores fora do intervalo.
      }
      ctx.addIssue({ code: "custom", message: "Informe um valor positivo. Ex.: 1.234,56." });
      return z.NEVER;
    }),
  date: z.string().refine(isCivilDate, "Informe uma data válida."),
  description: z.string().trim().min(1, "Informe a descrição.").max(120, "Use até 120 caracteres."),
  notes: z
    .string()
    .trim()
    .max(500, "Use até 500 caracteres.")
    .transform((value) => value || null),
});

function refreshTransactions() {
  revalidatePath("/lancamentos");
  revalidatePath("/contas");
  revalidatePath("/painel");
  revalidatePath("/faturas");
}

export async function saveTransactionAction(
  _previous: TransactionFormState,
  form: FormData,
): Promise<TransactionFormState> {
  const userId = await requireUserId();
  const parsed = transactionForm.safeParse({
    id: form.get("id"),
    kind: form.get("kind"),
    accountId: form.get("accountId"),
    installments: form.get("installments") || 1,
    confirmClosedStatement: form.get("confirmClosedStatement") === "on",
    destinationAccountId: form.get("destinationAccountId") || null,
    statementId: form.get("statementId") || null,
    categoryId: form.get("categoryId") || null,
    amount: form.get("amount"),
    date: form.get("date"),
    description: form.get("description"),
    notes: form.get("notes") ?? "",
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { ok: false, errors, message: "Revise os campos do lançamento." };
  }

  const { id, kind, destinationAccountId, statementId, categoryId, accountId, ...fields } =
    parsed.data;
  if (kind === "transfer") {
    if (!destinationAccountId)
      return { ok: false, errors: { destinationAccountId: "Selecione a conta de destino." } };
    const input = { ...fields, sourceAccountId: accountId, destinationAccountId, statementId };
    const result = id
      ? await updateTransfer(userId, id, input)
      : await createTransfer(userId, input);
    if (!result.ok) return result;
    refreshTransactions();
    return { ok: true, month: referenceMonth(input.date) };
  }
  if (statementId) return { ok: false, message: "Pagamento inválido." };
  if (!categoryId) return { ok: false, errors: { categoryId: "Selecione uma categoria." } };
  const input = { ...fields, kind, accountId, categoryId };
  const result = id
    ? await updateTransaction(userId, id, input)
    : await createTransaction(userId, input);
  if (!result.ok) return result;
  refreshTransactions();
  return { ok: true, month: referenceMonth(input.date) };
}

export async function deleteTransactionAction(
  id: string,
  confirmClosedStatement = false,
): Promise<TransactionFormState> {
  const userId = await requireUserId();
  if (
    !uuid.safeParse(id).success ||
    !z.boolean().safeParse(confirmClosedStatement).success ||
    !(await deleteTransaction(userId, id, confirmClosedStatement))
  ) {
    return {
      ok: false,
      message: "Lançamento não encontrado ou confirmação de fatura fechada necessária.",
    };
  }
  refreshTransactions();
  return { ok: true };
}

export async function deleteTransferAction(
  id: string,
  confirmClosedStatement = false,
): Promise<TransactionFormState> {
  const userId = await requireUserId();
  if (
    !uuid.safeParse(id).success ||
    !z.boolean().safeParse(confirmClosedStatement).success ||
    !(await deleteTransfer(userId, id, confirmClosedStatement))
  ) {
    return {
      ok: false,
      message: "Transferência não encontrada ou confirmação de fatura fechada necessária.",
    };
  }
  refreshTransactions();
  return { ok: true };
}

export async function getCardAccountIds() {
  const userId = await requireUserId();
  const { listAccounts } = await import("@/server/accounts");
  return (await listAccounts(userId))
    .filter((account) => account.type === "credit_card")
    .map((account) => account.id);
}
