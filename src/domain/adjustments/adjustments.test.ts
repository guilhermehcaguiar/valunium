import { describe, expect, it } from "vitest";
import { money } from "@/domain/money/money";
import { createBalanceAdjustment } from "./adjustments";

describe("createBalanceAdjustment", () => {
  it("retorna ajuste de entrada ou saída pela diferença do saldo", () => {
    expect(createBalanceAdjustment(money(100_000), money(125_000))).toEqual({
      kind: "adjustment_in",
      amount: money(25_000),
    });
    expect(createBalanceAdjustment(money(125_000), money(100_000))).toEqual({
      kind: "adjustment_out",
      amount: money(25_000),
    });
  });

  it("retorna null quando o saldo informado não muda", () => {
    expect(createBalanceAdjustment(money(100_000), money(100_000))).toBeNull();
  });

  it("rejeita moedas diferentes", () => {
    expect(() => createBalanceAdjustment(money(100, "BRL"), money(100, "USD"))).toThrow();
  });
});
