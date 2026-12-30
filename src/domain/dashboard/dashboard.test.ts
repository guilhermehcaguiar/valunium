import { describe, expect, it } from "vitest";
import { money } from "@/domain/money/money";
import { totalBalance } from "@/domain/dashboard/dashboard";

describe("totalBalance", () => {
  it("sums active non-credit-card account balances", () => {
    expect(
      totalBalance([
        { type: "checking", balance: money(12_500) },
        { type: "savings", balance: money(-2_000) },
        { type: "credit_card", balance: money(9_000) },
      ]),
    ).toEqual(money(10_500));
  });

  it("rejects different currencies among included accounts", () => {
    expect(() =>
      totalBalance([
        { type: "checking", balance: money(1, "BRL") },
        { type: "investment", balance: money(1, "USD") },
      ]),
    ).toThrow(/moedas diferentes/);
  });
});

describe("projectedTotalBalance", () => {
  it("sums projected balances excluding credit cards", async () => {
    const { projectedTotalBalance } = await import("@/domain/dashboard/dashboard");
    expect(
      projectedTotalBalance([
        { type: "checking", projectedBalance: money(12_500) },
        { type: "savings", projectedBalance: money(-2_000) },
        { type: "credit_card", projectedBalance: money(9_000) },
      ]),
    ).toEqual(money(10_500));
  });
});
