import { expect, it } from "vitest";
import { selectSeriesItems, recurrenceEndDate } from "./series";

it("seleciona o escopo e protege efetivados sem confirmação", () => {
  const items = [
    { index: 0, status: "scheduled" as const },
    { index: 1, status: "posted" as const },
    { index: 2, status: "scheduled" as const },
  ];
  expect(selectSeriesItems(items, 1, "this", false)).toEqual({
    selected: [],
    protected: [items[1]],
  });
  expect(selectSeriesItems(items, 1, "this_and_following", false)).toEqual({
    selected: [items[2]],
    protected: [items[1]],
  });
  expect(selectSeriesItems(items, 1, "all", true)).toEqual({ selected: items, protected: [] });
  expect(selectSeriesItems(items, 1, "all", false)).toEqual({
    selected: [items[0], items[2]],
    protected: [items[1]],
  });
  expect(selectSeriesItems(items, 1, "this", true)).toEqual({
    selected: [items[1]],
    protected: [],
  });
  expect(selectSeriesItems(items, 1, "this_and_following", true)).toEqual({
    selected: [items[1], items[2]],
    protected: [],
  });
});

it("encerra antes da ocorrência original e preserva um fim anterior", () => {
  expect(recurrenceEndDate("2026-03-01", null)).toBe("2026-02-28");
  expect(recurrenceEndDate("2026-03-01", "2026-01-31")).toBe("2026-01-31");
});

it("exige confirmação de efetivados e de faturas fechadas separadamente", async () => {
  const { selectInstallments } = await import("./series");
  const items = [
    { index: 1, status: "posted" as const, closingDate: "2020-01-10" },
    { index: 2, status: "posted" as const, closingDate: "2041-02-10" },
  ];
  expect(selectInstallments(items, 1, "all", "2030-01-01", false, false).selected).toEqual([]);
  expect(selectInstallments(items, 1, "all", "2030-01-01", true, false).selected).toEqual([
    items[1],
  ]);
  expect(selectInstallments(items, 1, "all", "2030-01-01", false, true).selected).toEqual([]);
  expect(selectInstallments(items, 1, "all", "2030-01-01", true, true).selected).toEqual(items);
});

it("redistribui o total restante sem alterar parcelas pagas", async () => {
  const { redistributeInstallments } = await import("./series");
  expect(
    redistributeInstallments(1001, [
      { index: 1, amount: 300, paid: true },
      { index: 2, amount: 350, paid: false },
      { index: 3, amount: 350, paid: false },
    ]),
  ).toEqual([
    { index: 2, amount: 351 },
    { index: 3, amount: 350 },
  ]);
  expect(() =>
    redistributeInstallments(301, [
      { index: 1, amount: 300, paid: true },
      { index: 2, amount: 350, paid: false },
      { index: 3, amount: 350, paid: false },
    ]),
  ).toThrow();
});
