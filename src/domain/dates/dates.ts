const saoPaulo = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
});
const dayFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const monthFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function civilToday(now: Date): string {
  return saoPaulo.format(now);
}

export function isReferenceMonth(value: string): boolean {
  return value.length === 7 && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isCivilDate(value: string): boolean {
  if (value.length !== 10 || !isReferenceMonth(value.slice(0, 7)) || !/-\d{2}$/.test(value))
    return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function referenceMonth(date: string): string {
  return date.slice(0, 7);
}

export function shiftMonth(month: string, offset: number): string | null {
  const date = new Date(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  const next = referenceMonth(date.toISOString());
  return isReferenceMonth(next) ? next : null;
}

export function monthRange(month: string) {
  const start = `${month}-01`;
  const lastDay = new Date(start);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  return { start, end: lastDay.toISOString().slice(0, 10) };
}

export function dayLabel(date: string, today: string): string {
  if (date === today) return "Hoje";
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (date === yesterday.toISOString().slice(0, 10)) return "Ontem";
  return dayFormatter.format(new Date(date));
}

export function monthLabel(month: string): string {
  return monthFormatter.format(new Date(`${month}-01`));
}

/** Formata uma data civil ISO sem conversão de fuso. */
export function formatDate(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}
