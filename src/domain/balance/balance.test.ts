import { describe, expect, it } from "vitest";
import { money } from "@/domain/money/money";
import { balanceEffect, computeBalance, type BalanceEntry } from "./balance";

const entry = (over: Partial<BalanceEntry>): BalanceEntry => ({
  kind: "expense",
  status: "posted",
  amount: money(1000),
  ...over,
});

describe("balanceEffect", () => {
  it("receita e entrada de transferência somam; despesa e saída subtraem", () => {
    expect(balanceEffect(entry({ kind: "income" }))).toEqual(money(1000));
    expect(balanceEffect(entry({ kind: "transfer_in" }))).toEqual(money(1000));
    expect(balanceEffect(entry({ kind: "expense" }))).toEqual(money(-1000));
    expect(balanceEffect(entry({ kind: "transfer_out" }))).toEqual(money(-1000));
    expect(balanceEffect(entry({ kind: "adjustment_in" }))).toEqual(money(1000));
    expect(balanceEffect(entry({ kind: "adjustment_out" }))).toEqual(money(-1000));
  });

  it("previsto não afeta o saldo atual", () => {
    expect(balanceEffect(entry({ kind: "income", status: "scheduled" }))).toEqual(money(0));
  });

  it("rejeita valor negativo no lançamento (o sinal vem do tipo)", () => {
    expect(() => balanceEffect(entry({ amount: money(-1) }))).toThrow();
  });
});

describe("computeBalance", () => {
  it("é o saldo inicial quando não há lançamentos", () => {
    expect(computeBalance(money(50_000), [])).toEqual(money(50_000));
  });

  it("soma saldo inicial com efetivados e ignora previstos", () => {
    const entries = [
      entry({ kind: "income", amount: money(840_000) }),
      entry({ kind: "expense", amount: money(31_248) }),
      entry({ kind: "transfer_out", amount: money(100_000) }),
      entry({ kind: "expense", amount: money(145_000), status: "scheduled" }),
    ];
    expect(computeBalance(money(10_000), entries)).toEqual(money(718_752));
  });

  it("pode ficar negativo", () => {
    expect(computeBalance(money(0), [entry({ amount: money(500) })])).toEqual(money(-500));
  });
});

it("estorno aumenta o saldo", async () => {
  const { balanceEffect } = await import("./balance");
  expect(
    balanceEffect({ kind: "refund", status: "posted", amount: { amount: 2000, currency: "BRL" } })
      .amount,
  ).toBe(2000);
});
