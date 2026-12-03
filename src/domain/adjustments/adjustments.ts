import { subtract, type Money } from "@/domain/money/money";
import type { EntryKind } from "@/domain/balance/balance";

export type BalanceAdjustment = {
  kind: Extract<EntryKind, "adjustment_in" | "adjustment_out">;
  amount: Money;
};

/** Cria o efeito efetivado que leva o saldo atual ao saldo informado. */
export function createBalanceAdjustment(current: Money, reported: Money): BalanceAdjustment | null {
  const difference = subtract(reported, current);
  if (difference.amount === 0) return null;
  return {
    kind: difference.amount > 0 ? "adjustment_in" : "adjustment_out",
    amount: { currency: difference.currency, amount: Math.abs(difference.amount) },
  };
}
