"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isCivilDate, referenceMonth } from "@/domain/dates/dates";
import { parseBRL } from "@/domain/money/money";
import { requireUserId } from "@/server/auth";
import { createTransaction, deleteTransaction, updateTransaction } from "@/server/transactions";

export type TransactionFormState = {
  ok: boolean;
  month?: string;
  errors?: Record<string, string>;
  message?: string;
};

const uuid = z.uuid({ error: "Selecione uma opção válida." });
const transactionForm = z.object({
  id: uuid.nullable(),
  kind: z.enum(["income", "expense"], { error: "Escolha o tipo." }),
  accountId: uuid,
  categoryId: uuid,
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
    categoryId: form.get("categoryId"),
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

  const { id, ...input } = parsed.data;
  const result = id
    ? await updateTransaction(userId, id, input)
    : await createTransaction(userId, input);
  if (!result.ok) return result;
  refreshTransactions();
  return { ok: true, month: referenceMonth(input.date) };
}

export async function deleteTransactionAction(id: string): Promise<TransactionFormState> {
  const userId = await requireUserId();
  if (!uuid.safeParse(id).success || !(await deleteTransaction(userId, id))) {
    return { ok: false, message: "Lançamento não encontrado." };
  }
  refreshTransactions();
  return { ok: true };
}
