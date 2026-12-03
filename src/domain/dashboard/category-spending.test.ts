import { describe, expect, it } from "vitest";
import { money } from "@/domain/money/money";
import { aggregateCategorySpending } from "@/domain/dashboard/category-spending";

const parent = { id: "food", name: "Alimentação", parentId: null };
const child = { id: "market", name: "Mercado", parentId: "food" };

describe("aggregateCategorySpending", () => {
  it("sums subcategories under their root and sorts by total descending", () => {
    const result = aggregateCategorySpending([
      {
        kind: "expense",
        status: "posted",
        amount: money(2_000),
        category: child,
        parentCategory: parent,
      },
      {
        kind: "expense",
        status: "posted",
        amount: money(4_000),
        category: parent,
        parentCategory: null,
      },
      {
        kind: "expense",
        status: "posted",
        amount: money(5_000),
        category: { id: "home", name: "Moradia", parentId: null },
        parentCategory: null,
      },
    ]);

    expect(result).toEqual({
      total: money(11_000),
      grossTotal: money(11_000),
      categories: [
        { id: "food", name: "Alimentação", amount: money(6_000), grossAmount: money(6_000) },
        { id: "home", name: "Moradia", amount: money(5_000), grossAmount: money(5_000) },
      ],
    });
  });

  it("ignores income, transfers, scheduled entries and expenses without categories", () => {
    const result = aggregateCategorySpending([
      {
        kind: "income",
        status: "posted",
        amount: money(9_000),
        category: parent,
        parentCategory: null,
      },
      {
        kind: "transfer_out",
        status: "posted",
        amount: money(8_000),
        category: parent,
        parentCategory: null,
      },
      {
        kind: "expense",
        status: "scheduled",
        amount: money(7_000),
        category: parent,
        parentCategory: null,
      },
      {
        kind: "expense",
        status: "posted",
        amount: money(6_000),
        category: null,
        parentCategory: null,
      },
    ]);

    expect(result).toEqual({ total: money(0), grossTotal: money(6000), categories: [] });
  });

  it("returns the overall posted expense total and checks currency consistency", () => {
    const result = aggregateCategorySpending([
      {
        kind: "expense",
        status: "posted",
        amount: money(1_250),
        category: parent,
        parentCategory: null,
      },
    ]);

    expect(result.total).toEqual(money(1_250));
    expect(result.categories[0]?.amount).toEqual(money(1_250));
    expect(() =>
      aggregateCategorySpending([
        {
          kind: "expense",
          status: "posted",
          amount: money(1, "USD"),
          category: parent,
          parentCategory: null,
        },
        {
          kind: "expense",
          status: "posted",
          amount: money(1),
          category: parent,
          parentCategory: null,
        },
      ]),
    ).toThrow(/moedas diferentes/);
  });
});

it("estorno reduz o gasto da categoria", async () => {
  const { aggregateCategorySpending } = await import("./category-spending");
  const category = { id: "food", name: "Alimentação", parentId: null };
  expect(
    aggregateCategorySpending([
      {
        kind: "expense",
        status: "posted",
        amount: { amount: 5000, currency: "BRL" },
        category,
        parentCategory: null,
      },
      {
        kind: "refund",
        status: "posted",
        amount: { amount: 2000, currency: "BRL" },
        category,
        parentCategory: null,
      },
    ]).total.amount,
  ).toBe(3000);
});

it("calcula barras pela despesa bruta mesmo com estornos", () => {
  const result = aggregateCategorySpending([
    {
      kind: "expense",
      status: "posted",
      amount: money(10000),
      category: parent,
      parentCategory: null,
    },
    {
      kind: "refund",
      status: "posted",
      amount: money(12000),
      category: parent,
      parentCategory: null,
    },
    {
      kind: "expense",
      status: "posted",
      amount: money(5000),
      category: { id: "home", name: "Moradia", parentId: null },
      parentCategory: null,
    },
  ]);
  expect(result.grossTotal).toEqual(money(15000));
  expect(result.categories.find((category) => category.id === "food")?.grossAmount).toEqual(
    money(10000),
  );
  expect(result.categories.find((category) => category.id === "food")?.amount).toEqual(
    money(-2000),
  );
});

it("inclui despesas sem categoria no denominador bruto", () => {
  const result = aggregateCategorySpending([
    {
      kind: "expense",
      status: "posted",
      amount: money(1000),
      category: null,
      parentCategory: null,
    },
  ]);
  expect(result.grossTotal).toEqual(money(1000));
});

it("calcula participação pelos líquidos positivos", async () => {
  const { categorySpendingPercentage } = await import("./category-spending");
  expect(categorySpendingPercentage(-200, [-200, 500, 1500])).toBe(0);
  expect(categorySpendingPercentage(500, [-200, 500, 1500])).toBe(25);
  expect(categorySpendingPercentage(0, [0, -100])).toBe(0);
});
