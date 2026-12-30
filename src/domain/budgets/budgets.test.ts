import { describe, expect, it } from "vitest";
import { budgetProgress, budgetForMonth, budgetThresholds, belongsToBudgetMonth } from "./budgets";

describe("budget rules", () => {
  it("uses posted expenses and subtracts refunds, including child categories", () => {
    expect(
      budgetProgress("food", 10000, [
        { categoryId: "food", parentId: null, kind: "expense", status: "posted", amount: 7000 },
        { categoryId: "market", parentId: "food", kind: "expense", status: "posted", amount: 2000 },
        { categoryId: "market", parentId: "food", kind: "refund", status: "posted", amount: 1000 },
        { categoryId: "food", parentId: null, kind: "expense", status: "scheduled", amount: 5000 },
      ]),
    ).toEqual({ spent: 8000, percentage: 80 });
  });
  it("uses the reference month for installments and the civil date otherwise", () => {
    expect(belongsToBudgetMonth({ date: "2044-01-30", referenceMonth: "2044-02" }, "2044-02")).toBe(
      true,
    );
    expect(belongsToBudgetMonth({ date: "2044-01-30", referenceMonth: null }, "2044-01")).toBe(
      true,
    );
    expect(belongsToBudgetMonth({ date: "2044-01-30", referenceMonth: "2044-02" }, "2044-01")).toBe(
      false,
    );
  });
  it("selects the most recent version effective in the selected month", () => {
    const versions = [
      { validFromMonth: "2044-01", amount: 100 },
      { validFromMonth: "2044-03", amount: 200 },
    ];
    expect(budgetForMonth(versions, "2044-02")?.amount).toBe(100);
    expect(budgetForMonth(versions, "2044-03")?.amount).toBe(200);
    expect(budgetForMonth(versions, "2043-12")).toBeUndefined();
  });
  it("detects both thresholds exactly without rounding up", () => {
    expect(budgetThresholds(7999, 10000)).toEqual([]);
    expect(budgetThresholds(8000, 10000)).toEqual([80]);
    expect(budgetThresholds(10000, 10000)).toEqual([80, 100]);
  });
});
