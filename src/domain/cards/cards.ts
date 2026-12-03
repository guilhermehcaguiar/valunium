import { add, split, type Money } from "@/domain/money/money";
import { monthRange, referenceMonth, shiftMonth } from "@/domain/dates/dates";

export function validateCard(card: {
  creditLimit: number;
  closingDay: number;
  dueDay: number;
}): boolean {
  return (
    Number.isSafeInteger(card.creditLimit) &&
    card.creditLimit > 0 &&
    [card.closingDay, card.dueDay].every((day) => Number.isInteger(day) && day >= 1 && day <= 31)
  );
}

function dateInMonth(month: string, day: number): string {
  return `${month}-${String(Math.min(day, Number(monthRange(month).end.slice(8)))).padStart(2, "0")}`;
}

export function statementMonth(date: string, closingDay: number): string {
  const month = referenceMonth(date);
  if (date < dateInMonth(month, closingDay)) return month;
  const next = shiftMonth(month, 1);
  if (!next) throw new Error("Mês fora do intervalo suportado.");
  return next;
}

export function statementDates(month: string, closingDay: number, dueDay: number) {
  const dueMonth = dueDay > closingDay ? month : shiftMonth(month, 1);
  if (!dueMonth) throw new Error("Mês fora do intervalo suportado.");
  return { closingDate: dateInMonth(month, closingDay), dueDate: dateInMonth(dueMonth, dueDay) };
}

export function statementStatus(today: string, closingDate: string, total: number, paid: number) {
  if (today < closingDate) return "open";
  return total > 0 && paid >= total ? "paid" : "closed";
}

export function planInstallments(date: string, count: number, closingDay: number, amount: Money) {
  if (!Number.isInteger(count) || count < 1 || count > 24 || amount.amount < count)
    throw new RangeError("Número de parcelas ou valor inválido.");
  const firstStatement = statementMonth(date, closingDay);
  return split(amount, count).map((part, index) => {
    const month = shiftMonth(referenceMonth(date), index);
    const statement = shiftMonth(firstStatement, index);
    if (!month || !statement) throw new RangeError("Mês fora do intervalo suportado.");
    return {
      date: dateInMonth(month, Number(date.slice(8))),
      referenceMonth: month,
      statementMonth: statement,
      amount: part,
    };
  });
}

export function availableLimit(creditLimit: Money, balance: Money): Money {
  return add(creditLimit, balance);
}

export function requiresClosedStatementConfirmation(
  today: string,
  closingDates: readonly string[],
) {
  return closingDates.some((date) => date <= today);
}

/** Data civil `days` dias depois (sem fuso: aritmética em UTC sobre a data). */
function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Faturas que o painel mostra: as fechadas (o chamador já tirou as pagas) e o ciclo
 * aberto atual de cada cartão — o que fecha nos próximos 31 dias. Ciclos futuros
 * (parcelas lançadas) ficam na tela da fatura.
 */
export function selectDashboardStatements<
  T extends { accountId: string; closingDate: string; dueDate: string },
>(items: readonly T[], today: string): T[] {
  const horizon = addDays(today, 31);
  return items
    .filter((item) => item.closingDate <= horizon)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
