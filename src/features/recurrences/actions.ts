"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { civilToday, isCivilDate } from "@/domain/dates/dates";
import { isValidConfirmationDate } from "@/domain/recurrences/recurrences";
import { parseBRL } from "@/domain/money/money";
import { requireUserId } from "@/server/auth";
import { confirmScheduledTransaction, createRecurrence, endRecurrence } from "@/server/recurrences";
import { changeRecurrenceSeries } from "@/server/series";

export type FormState = { ok: boolean; message?: string };
const schema = z
  .object({
    accountId: z.uuid(),
    categoryId: z.uuid(),
    kind: z.enum(["income", "expense"]),
    amount: z
      .string()
      .max(32)
      .transform((value, ctx) => {
        try {
          const n = parseBRL(value);
          if (Number.isSafeInteger(n) && n > 0 && n <= 2147483647) return n;
        } catch {}
        ctx.addIssue({ code: "custom", message: "Valor inválido" });
        return z.NEVER;
      }),
    description: z.string().trim().min(1).max(120),
    frequency: z.enum(["weekly", "monthly", "yearly"]),
    interval: z.coerce.number().int().min(1).max(120),
    startDate: z.string().refine((value) => isCivilDate(value) && value >= "1900-01-01"),
    endDate: z
      .string()
      .refine((value) => !value || isCivilDate(value))
      .transform((value) => value || null),
  })
  .refine((value) => !value.endDate || value.endDate >= value.startDate);

export async function createRecurrenceAction(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const userId = await requireUserId();
  const parsed = schema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success)
    return { ok: false, message: "Revise os campos e informe datas e valor válidos." };
  const result = await createRecurrence(userId, parsed.data);
  if (!result.ok) return result;
  revalidatePath("/recorrencias");
  revalidatePath("/lancamentos");
  return { ok: true, message: "Recorrência criada." };
}
export async function endRecurrenceAction(_state: FormState, form: FormData): Promise<FormState> {
  const userId = await requireUserId();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success || !(await endRecurrence(userId, id.data)))
    return { ok: false, message: "Recorrência não encontrada." };
  revalidatePath("/recorrencias");
  revalidatePath("/lancamentos");
  return { ok: true, message: "Recorrência encerrada." };
}

export async function confirmScheduledAction(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const userId = await requireUserId();
  const id = z.uuid().safeParse(form.get("id"));
  const date = z.string().refine(isCivilDate).safeParse(form.get("date"));
  const amountText = z.string().max(32).safeParse(form.get("amount"));
  let amount = 0;
  try {
    if (amountText.success) amount = parseBRL(amountText.data);
  } catch {}
  if (
    !id.success ||
    !date.success ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > 2147483647
  )
    return { ok: false, message: "Informe valor e data válidos." };
  if (!isValidConfirmationDate(date.data, civilToday(new Date())))
    return { ok: false, message: "A data da confirmação não pode ser futura." };
  if (
    !(await confirmScheduledTransaction(
      userId,
      id.data,
      amount,
      date.data,
      form.get("confirmClosedStatement") === "on",
    ))
  )
    return {
      ok: false,
      message: "Previsto não encontrado, já confirmado ou em fatura fechada: marque a confirmação.",
    };
  for (const path of ["/lancamentos", "/painel", "/contas", "/faturas"]) revalidatePath(path);
  return { ok: true, message: "Previsto confirmado." };
}

export async function changeRecurrenceSeriesAction(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const userId = await requireUserId();
  const parsed = z
    .object({
      id: z.uuid(),
      scope: z.enum(["this", "this_and_following", "all"]),
      operation: z.enum(["edit", "delete"]),
      description: z.string().trim().max(120).optional(),
      amount: z.string().max(32).optional(),
      total: z.string().max(32).optional(),
      categoryId: z
        .union([z.uuid(), z.literal("")])
        .optional()
        .transform((value) => value || undefined),
    })
    .safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { ok: false, message: "Revise os dados da série." };
  let change: Parameters<typeof changeRecurrenceSeries>[4] = { operation: "delete" };
  if (parsed.data.operation === "edit") {
    let amount = 0;
    try {
      amount = parseBRL(parsed.data.amount ?? "");
    } catch {}
    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > 2147483647 ||
      !parsed.data.description
    )
      return { ok: false, message: "Informe valor e descrição válidos." };
    let total: number | undefined;
    if (parsed.data.total) {
      try {
        total = parseBRL(parsed.data.total);
      } catch {
        return { ok: false, message: "Informe um valor total válido." };
      }
      if (!Number.isSafeInteger(total) || total <= 0 || total > 2147483647)
        return { ok: false, message: "Informe um valor total válido." };
    }
    change = {
      total,
      operation: "edit",
      amount,
      description: parsed.data.description,
      categoryId: parsed.data.categoryId,
    };
  }
  const ok = await changeRecurrenceSeries(
    userId,
    parsed.data.id,
    parsed.data.scope,
    form.get("includePosted") === "on",
    change,
    form.get("confirmClosedStatement") === "on",
  );
  if (!ok)
    return {
      ok: false,
      message: "Itens já confirmados: marque a confirmação, ou verifique a série.",
    };
  for (const path of ["/lancamentos", "/recorrencias", "/painel", "/contas", "/faturas"])
    revalidatePath(path);
  return {
    ok: true,
    message: change.operation === "edit" ? "Série atualizada." : "Série excluída.",
  };
}
