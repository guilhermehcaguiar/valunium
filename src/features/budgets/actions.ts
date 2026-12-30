"use server";
import { z } from "zod";
import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { civilToday, referenceMonth } from "@/domain/dates/dates";
import { parseBRL } from "@/domain/money/money";
import { requireUserId } from "@/server/auth";
import { saveBudget } from "@/server/budgets";
import { evaluateNotifications } from "@/server/notifications";

export type BudgetFormState = { ok: boolean; error?: string };

async function persist(userId: string, categoryId: string, amount: number | null) {
  await connection();
  // Vigência: a alteração vale a partir do mês corrente (PRD §4.7).
  await saveBudget(userId, categoryId, referenceMonth(civilToday(new Date())), amount);
  await evaluateNotifications(userId);
  revalidatePath("/orcamentos");
  revalidatePath("/painel");
}

export async function saveBudgetAction(
  _prev: BudgetFormState,
  form: FormData,
): Promise<BudgetFormState> {
  const userId = await requireUserId();
  const parsed = z
    .object({ categoryId: z.uuid("Escolha uma categoria."), amount: z.string().trim().max(32) })
    .safeParse({ categoryId: form.get("categoryId"), amount: form.get("amount") ?? "" });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  let amount: number;
  try {
    amount = parseBRL(parsed.data.amount);
  } catch {
    return { ok: false, error: "Informe um valor válido, por exemplo 500,00." };
  }
  if (!Number.isSafeInteger(amount) || amount <= 0)
    return { ok: false, error: "Informe um valor maior que zero." };
  try {
    await persist(userId, parsed.data.categoryId, amount);
  } catch {
    return { ok: false, error: "Não foi possível salvar o orçamento." };
  }
  return { ok: true };
}

export async function removeBudgetAction(categoryId: string): Promise<BudgetFormState> {
  const userId = await requireUserId();
  const id = z.uuid().safeParse(categoryId);
  if (!id.success) return { ok: false, error: "Categoria inválida." };
  await persist(userId, id.data, null);
  return { ok: true };
}
