"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { connection } from "next/server";
import { civilToday, isCivilDate } from "@/domain/dates/dates";
import { goalDeadlineError } from "@/domain/goals/goals";
import { parseBRL } from "@/domain/money/money";
import { requireUserId } from "@/server/auth";
import { addGoalMovement, createGoal, deleteGoal } from "@/server/goals";

export type GoalFormState = { ok: boolean; error?: string };

const cents = z
  .string()
  .max(32)
  .transform((value, ctx) => {
    try {
      const amount = parseBRL(value);
      if (Number.isSafeInteger(amount) && amount > 0) return amount;
    } catch {
      /* valor inválido */
    }
    ctx.addIssue({ code: "custom", message: "Informe um valor maior que zero, ex.: 1.000,00." });
    return z.NEVER;
  });

export async function createGoalAction(
  _prev: GoalFormState,
  form: FormData,
): Promise<GoalFormState> {
  const userId = await requireUserId();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Dê um nome à meta.").max(80, "Use até 80 caracteres."),
      target: cents,
      deadline: z.string().refine(isCivilDate, "Informe um prazo válido."),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  await connection();
  const deadlineError = goalDeadlineError(parsed.data.deadline, civilToday(new Date()));
  if (deadlineError) return { ok: false, error: deadlineError };
  await createGoal(userId, parsed.data);
  revalidatePath("/metas");
  return { ok: true };
}

export async function addGoalMovementAction(
  _prev: GoalFormState,
  form: FormData,
): Promise<GoalFormState> {
  const userId = await requireUserId();
  const parsed = z
    .object({ goalId: z.uuid(), amount: cents, kind: z.enum(["contribution", "withdrawal"]) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { goalId, amount, kind } = parsed.data;
  const error = await addGoalMovement(userId, goalId, kind === "withdrawal" ? -amount : amount);
  if (error) return { ok: false, error };
  revalidatePath("/metas");
  return { ok: true };
}

export async function deleteGoalAction(goalId: string, confirm: boolean): Promise<GoalFormState> {
  const userId = await requireUserId();
  const id = z.uuid().safeParse(goalId);
  if (!id.success || confirm !== true) return { ok: false, error: "Confirme a exclusão." };
  await deleteGoal(userId, id.data);
  revalidatePath("/metas");
  return { ok: true };
}
