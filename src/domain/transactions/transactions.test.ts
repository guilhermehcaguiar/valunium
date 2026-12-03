import { expect, test } from "vitest";
import { money } from "@/domain/money/money";
import { groupTransactionsByDay, summarizeMonth, type DatedEntry } from "./transactions";

const entries: DatedEntry[] = [
  { date: "2026-12-02", kind: "expense", status: "posted", amount: money(2300) },
  { date: "2026-12-03", kind: "income", status: "posted", amount: money(10000) },
  { date: "2026-12-02", kind: "transfer_out", status: "posted", amount: money(700) },
  { date: "2026-12-02", kind: "expense", status: "scheduled", amount: money(500) },
];

test("agrupa dias em ordem decrescente e soma os efeitos no saldo", () => {
  expect(groupTransactionsByDay(entries)).toEqual([
    { date: "2026-12-03", entries: [entries[1]], total: money(10000) },
    { date: "2026-12-02", entries: [entries[0], entries[2], entries[3]], total: money(-3000) },
  ]);
});

test("resume receitas e despesas efetivadas sem somar transferências", () => {
  expect(summarizeMonth(entries)).toEqual({
    income: money(10000),
    expense: money(2300),
    result: money(7700),
  });
});
