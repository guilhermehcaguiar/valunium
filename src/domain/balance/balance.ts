import { add, money, negate, type Money } from "@/domain/money/money";

/** Como um lançamento movimenta a conta. Transferência gera um par in/out. */
export type EntryKind =
  | "income"
  | "expense"
  | "refund"
  | "transfer_in"
  | "transfer_out"
  | "adjustment_in"
  | "adjustment_out";
export type EntryStatus = "posted" | "scheduled";

export interface BalanceEntry {
  kind: EntryKind;
  status: EntryStatus;
  /** Valor sempre positivo; o sinal é dado por `kind`. */
  amount: Money;
}

/** Efeito de um lançamento no saldo atual da conta. Previstos não contam. */
export function balanceEffect(entry: BalanceEntry): Money {
  if (entry.amount.amount < 0) {
    throw new RangeError("Valor do lançamento deve ser positivo; o sinal vem do tipo.");
  }
  if (entry.status !== "posted") return money(0, entry.amount.currency);
  return entry.kind === "income" ||
    entry.kind === "refund" ||
    entry.kind === "transfer_in" ||
    entry.kind === "adjustment_in"
    ? entry.amount
    : negate(entry.amount);
}

/** Saldo é sempre derivado: saldo inicial + efeito dos lançamentos efetivados. */
export function computeBalance(initial: Money, entries: readonly BalanceEntry[]): Money {
  return entries.reduce((acc, e) => add(acc, balanceEffect(e)), initial);
}
