import { isCivilDate, monthRange, shiftMonth } from "@/domain/dates/dates";

export function isValidConfirmationDate(date: string, today: string): boolean {
  return isCivilDate(date) && isCivilDate(today) && date <= today;
}

export type RecurrenceSchedule = {
  startDate: string;
  endDate: string | null;
  frequency: "weekly" | "monthly" | "yearly";
  interval: number;
};

export function addMonths(date: string, months: number): string {
  const month = shiftMonth(date.slice(0, 7), months);
  if (!month) throw new Error("Data fora do intervalo suportado.");
  return `${month}-${String(Math.min(Number(date.slice(8)), Number(monthRange(month).end.slice(8)))).padStart(2, "0")}`;
}

export function occurrences(rule: RecurrenceSchedule, horizon: string) {
  if (
    !isCivilDate(rule.startDate) ||
    !isCivilDate(horizon) ||
    (rule.endDate !== null && !isCivilDate(rule.endDate)) ||
    !Number.isSafeInteger(rule.interval) ||
    rule.interval < 1
  )
    throw new Error("Recorrência inválida.");
  const end = rule.endDate && rule.endDate < horizon ? rule.endDate : horizon;
  const result: { date: string; seriesIndex: number }[] = [];
  for (let seriesIndex = 0; ; seriesIndex++) {
    let date: string;
    if (rule.frequency === "weekly") {
      const value = new Date(`${rule.startDate}T00:00:00Z`);
      value.setUTCDate(value.getUTCDate() + seriesIndex * rule.interval * 7);
      if (!Number.isFinite(value.getTime()) || value.getUTCFullYear() > 9999) break;
      date = value.toISOString().slice(0, 10);
    } else {
      try {
        date = addMonths(
          rule.startDate,
          seriesIndex * rule.interval * (rule.frequency === "yearly" ? 12 : 1),
        );
      } catch {
        break;
      }
    }
    if (date > end) break;
    result.push({ date, seriesIndex });
  }
  return result;
}

export function materializationPlan(
  rule: RecurrenceSchedule,
  horizon: string,
  materializedUntil: string | null,
) {
  return occurrences(rule, horizon).filter(
    ({ date }) => !materializedUntil || date > materializedUntil,
  );
}

export function isRecentStartDate(startDate: string, today: string): boolean {
  if (!isCivilDate(startDate) || !isCivilDate(today)) return false;
  const earliest = new Date(`${today}T00:00:00Z`);
  earliest.setUTCDate(earliest.getUTCDate() - 31);
  return startDate >= earliest.toISOString().slice(0, 10);
}

export function scheduledUrgency(date: string, today: string): "overdue" | "upcoming" | null {
  if (date < today) return "overdue";
  const limit = new Date(`${today}T00:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() + 7);
  return date <= limit.toISOString().slice(0, 10) ? "upcoming" : null;
}

const FREQUENCY_SINGLE = { weekly: "Semanal", monthly: "Mensal", yearly: "Anual" } as const;
const FREQUENCY_UNIT = { weekly: "semanas", monthly: "meses", yearly: "anos" } as const;

/** Rótulo da frequência para a UI: "Mensal", "A cada 3 meses"... */
export function frequencyLabel(frequency: keyof typeof FREQUENCY_SINGLE, interval: number): string {
  return interval === 1
    ? FREQUENCY_SINGLE[frequency]
    : `A cada ${interval} ${FREQUENCY_UNIT[frequency]}`;
}

export function isRecurrenceAccountKindAllowed(
  accountType: "checking" | "savings" | "wallet" | "credit_card" | "investment",
  kind: "income" | "expense",
): boolean {
  return accountType !== "credit_card" || kind === "expense";
}
