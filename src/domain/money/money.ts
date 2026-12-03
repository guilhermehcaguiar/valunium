/**
 * Dinheiro como inteiro em centavos + código de moeda (ADR-0004).
 * Nunca usar ponto flutuante para valores monetários.
 */
export type Currency = "BRL" | "USD" | "EUR";

export interface Money {
  /** Valor em centavos (inteiro, pode ser negativo). */
  readonly amount: number;
  readonly currency: Currency;
}

export function money(amount: number, currency: Currency = "BRL"): Money {
  if (!Number.isSafeInteger(amount)) {
    throw new RangeError(`Valor monetário deve ser um inteiro seguro em centavos: ${amount}`);
  }
  return { amount, currency };
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new TypeError(`Não é possível combinar moedas diferentes: ${a.currency} e ${b.currency}`);
  }
}

export function add(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return money(a.amount + b.amount, a.currency);
}

export function subtract(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return money(a.amount - b.amount, a.currency);
}

export function negate(m: Money): Money {
  return money(-m.amount || 0, m.currency);
}

export function sum(values: readonly Money[], currency: Currency = "BRL"): Money {
  return values.reduce((acc, m) => add(acc, m), money(0, values[0]?.currency ?? currency));
}

export function isNegative(m: Money): boolean {
  return m.amount < 0;
}

/**
 * Divide um valor em `parts` parcelas inteiras. O resto de centavos vai para a
 * primeira parcela (PRD §4.4), preservando o total.
 */
export function split(m: Money, parts: number): Money[] {
  if (!Number.isInteger(parts) || parts < 1) {
    throw new RangeError(`Número de parcelas inválido: ${parts}`);
  }
  const base = Math.trunc(m.amount / parts);
  const remainder = m.amount - base * parts;
  return Array.from({ length: parts }, (_, i) =>
    money(i === 0 ? base + remainder : base, m.currency),
  );
}

const formatters = new Map<Currency, Intl.NumberFormat>();
const integerFormatters = new Map<Currency, Intl.NumberFormat>();

function getIntegerFormatter(currency: Currency): Intl.NumberFormat {
  let formatter = integerFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
    integerFormatters.set(currency, formatter);
  }
  return formatter;
}

function splitAmount(amount: number): { sign: string; whole: number; cents: number } {
  const sign = amount < 0 ? "-" : "";
  const absoluteAmount = Math.abs(amount);
  return {
    sign,
    whole: Math.floor(absoluteAmount / 100),
    cents: absoluteAmount % 100,
  };
}

function formatInteger(amount: number, currency: Currency): string {
  // BigInt keeps the integer portion exact, including for values near MAX_SAFE_INTEGER.
  return getIntegerFormatter(currency).format(BigInt(amount));
}

function formatCents(cents: number): string {
  return cents.toString().padStart(2, "0");
}

/** Formata para exibição (pt-BR). Usar apenas na borda (UI). */
export function formatMoney(m: Money): string {
  let formatter = formatters.get(m.currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: m.currency });
    formatters.set(m.currency, formatter);
  }

  const { sign, whole, cents } = splitAmount(m.amount);
  const currencyAndWhole = formatInteger(whole, m.currency);
  const decimalSeparator =
    formatter.formatToParts(0).find((part) => part.type === "decimal")?.value ?? ",";
  const formattedWhole = currencyAndWhole.replace(/\s/g, " ");

  // Intl places the sign before the currency in pt-BR; apply it separately to retain -R$.
  return `${sign}${formattedWhole}${decimalSeparator}${formatCents(cents)}`;
}

/** Converte centavos para texto de edição pt-BR, sem símbolo de moeda. */
export function toInputText(amount: number): string {
  const { sign, whole, cents } = splitAmount(amount);
  const formattedWhole = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(
    BigInt(whole),
  );
  return `${sign}${formattedWhole},${formatCents(cents)}`;
}

const BRL_INPUT = /^(-)?(?:R\$)?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

/** Converte texto digitado em pt-BR ("1.234,56", "R$ 58,9", "45") para centavos. */
export function parseBRL(input: string): number {
  const match = BRL_INPUT.exec(input.trim().replace(/^-\s*R\$/, "-"));
  if (!match) {
    throw new SyntaxError(`Valor inválido: "${input}"`);
  }
  const [, sign, intPart, decPart = ""] = match;
  const cents = Number(intPart.replaceAll(".", "")) * 100 + Number(decPart.padEnd(2, "0"));
  return sign ? -cents : cents;
}
