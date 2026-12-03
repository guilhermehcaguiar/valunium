"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseBRL } from "@/domain/money/money";
import { civilToday } from "@/domain/dates/dates";
import {
  accountInput,
  archiveAccount,
  createAccount,
  updateAccount,
  createBalanceAdjustmentEntry,
} from "@/server/accounts";
import { requireUserId } from "@/server/auth";

export type FormState = { ok: boolean; errors?: Record<string, string>; message?: string };

function parseForm(formData: FormData) {
  let initialBalance: number;
  try {
    initialBalance = parseBRL(String(formData.get("initialBalance") || "0"));
  } catch {
    return { success: false as const, errors: { initialBalance: "Valor inválido. Ex.: 1.234,56" } };
  }
  const parsed = accountInput.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    initialBalance,
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { success: false as const, errors };
  }
  return { success: true as const, data: parsed.data };
}

export async function saveAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await requireUserId();
  const parsed = parseForm(formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors };

  const id = formData.get("id");
  if (typeof id === "string" && id) {
    const ok = await updateAccount(userId, id, parsed.data);
    if (!ok) return { ok: false, message: "Conta não encontrada." };
  } else {
    await createAccount(userId, parsed.data);
  }
  revalidatePath("/contas");
  revalidatePath("/painel");
  return { ok: true };
}

export async function archiveAccountAction(id: string): Promise<FormState> {
  const userId = await requireUserId();
  const ok = await archiveAccount(userId, id);
  revalidatePath("/contas");
  revalidatePath("/painel");
  return ok ? { ok: true } : { ok: false, message: "Conta não encontrada." };
}

export async function adjustInvestmentBalanceAction(
  accountId: string,
  value: string,
): Promise<FormState> {
  const userId = await requireUserId();
  if (!z.uuid().safeParse(accountId).success) {
    return { ok: false, message: "Conta de investimento não encontrada." };
  }
  let amount: number;
  try {
    amount = parseBRL(value);
  } catch {
    return { ok: false, message: "Valor inválido. Ex.: 1.234,56" };
  }
  const result = await createBalanceAdjustmentEntry(
    userId,
    accountId,
    amount,
    civilToday(new Date()),
  );
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/contas");
  revalidatePath("/lancamentos");
  revalidatePath("/painel");
  return { ok: true, message: result.changed ? "Saldo ajustado." : "O saldo já está atualizado." };
}
