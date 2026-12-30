import { isReferenceMonth } from "@/domain/dates/dates";

export function monthlySavings(
  target: number,
  saved: number,
  currentMonth: string,
  deadlineMonth: string,
): number {
  if (
    !Number.isSafeInteger(target) ||
    target <= 0 ||
    !Number.isSafeInteger(saved) ||
    !isReferenceMonth(currentMonth) ||
    !isReferenceMonth(deadlineMonth)
  )
    throw new Error("Invalid goal");
  const [currentYear, currentPart] = currentMonth.split("-").map(Number);
  const [deadlineYear, deadlinePart] = deadlineMonth.split("-").map(Number);
  const months = Math.max(1, (deadlineYear - currentYear) * 12 + deadlinePart - currentPart + 1);
  const remaining = Math.max(0, target - saved);
  if (!Number.isSafeInteger(remaining)) throw new Error("Amount exceeds safe range");
  return Math.ceil(remaining / months);
}

/** Movimento de meta: aporte (positivo) ou retirada (negativa) sem deixar o guardado negativo. */
export function goalMovementError(saved: number, delta: number): string | null {
  if (saved + delta < 0) return "A retirada é maior que o valor guardado.";
  return null;
}

/** O prazo de uma meta nova é hoje ou uma data futura (datas civis ISO comparáveis). */
export function goalDeadlineError(deadline: string, today: string): string | null {
  return deadline < today ? "O prazo precisa ser hoje ou depois." : null;
}
