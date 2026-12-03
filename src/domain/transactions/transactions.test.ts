import { expect, test } from "vitest";
import { money } from "@/domain/money/money";
import {
  groupTransactionsByDay,
  isTransfer,
  summarizeMonth,
  type DatedEntry,
} from "./transactions";

const entries: DatedEntry[] = [
  { date: "2026-12-02", kind: "expense", status: "posted", amount: money(2300) },
  { date: "2026-12-03", kind: "income", status: "posted", amount: money(10000) },
  { date: "2026-12-02", kind: "transfer_out", status: "posted", amount: money(700) },
  { date: "2026-12-02", kind: "expense", status: "scheduled", amount: money(500) },
  { date: "2026-12-04", kind: "adjustment_in", status: "posted", amount: money(2000) },
];

test("agrupa dias em ordem decrescente e soma os efeitos, sem contar transferências", () => {
  expect(groupTransactionsByDay(entries)).toEqual([
    { date: "2026-12-04", entries: [entries[4]], total: money(2000) },
    { date: "2026-12-03", entries: [entries[1]], total: money(10000) },
    { date: "2026-12-02", entries: [entries[0], entries[2], entries[3]], total: money(-2300) },
  ]);
});

test("resume receitas e despesas efetivadas sem somar transferências", () => {
  expect(summarizeMonth(entries)).toEqual({
    income: money(10000),
    expense: money(2300),
    result: money(7700),
  });
});

test("identifica os dois lados de uma transferência", () => {
  expect(isTransfer({ kind: "transfer_in" })).toBe(true);
  expect(isTransfer({ kind: "transfer_out" })).toBe(true);
  expect(isTransfer({ kind: "expense" })).toBe(false);
  expect(isTransfer({ kind: "adjustment_out" })).toBe(false);
});

test("estorno reduz despesas e aumenta resultado", async () => {
  const { summarizeMonth } = await import("./transactions");
  expect(
    summarizeMonth([
      { kind: "refund", status: "posted", amount: { amount: 2000, currency: "BRL" } },
    ]),
  ).toEqual({
    income: { amount: 0, currency: "BRL" },
    expense: { amount: -2000, currency: "BRL" },
    result: { amount: 2000, currency: "BRL" },
  });
});
