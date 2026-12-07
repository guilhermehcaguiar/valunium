import { expect, test } from "vitest";
import { filterTransactions, parseTransactionFilters } from "./filters";

const account = "550e8400-e29b-41d4-a716-446655440000";
const category = "550e8400-e29b-41d4-a716-446655440001";
const base = {
  accountId: account,
  categoryId: category,
  categoryParentId: null,
  transferSourceId: null,
  transferDestinationId: null,
  status: "posted" as const,
  date: "2030-01-10",
};
const entries = [
  { ...base, kind: "income" as const, description: "Salário" },
  {
    ...base,
    kind: "expense" as const,
    description: "Café",
    categoryId: "child",
    categoryParentId: category,
    status: "scheduled" as const,
    date: "2030-01-09",
  },
  { ...base, kind: "refund" as const, description: "Estorno" },
  {
    ...base,
    kind: "transfer_out" as const,
    description: "Movimento",
    accountId: "other",
    transferDestinationId: account,
  },
  {
    ...base,
    kind: "transfer_in" as const,
    description: "Movimento",
    accountId: "other",
    transferSourceId: account,
  },
  { ...base, kind: "adjustment_in" as const, description: "Café" },
  { ...base, kind: "expense" as const, description: "Hoje", status: "scheduled" as const },
];
const today = "2030-01-10";
test("busca sem acentos e não encontra ajustes", () => {
  expect(filterTransactions(entries, { q: "CAFE", today })).toEqual([entries[1]]);
});
test("filtra tipos incluindo estornos e ambas as transferências", () => {
  expect(filterTransactions(entries, { kind: "expense", today })).toEqual([
    entries[1],
    entries[2],
    entries[6],
  ]);
  expect(filterTransactions(entries, { kind: "transfer", today })).toEqual([
    entries[3],
    entries[4],
  ]);
  expect(filterTransactions(entries, { kind: "income", today })).toEqual([entries[0]]);
});
test("conta inclui origem e destino; categoria inclui filhos", () => {
  expect(filterTransactions(entries, { accountId: account, today })).toEqual(entries);
  expect(filterTransactions(entries, { categoryId: category, today })).toEqual(entries);
});
test("status previsto inclui atraso, atraso exige data anterior e combina filtros", () => {
  expect(filterTransactions(entries, { status: "scheduled", today })).toEqual([
    entries[1],
    entries[6],
  ]);
  expect(filterTransactions(entries, { status: "overdue", today })).toEqual([entries[1]]);
  expect(filterTransactions(entries, { status: "posted", kind: "income", today })).toEqual([
    entries[0],
  ]);
  expect(
    filterTransactions(entries, { q: "cafe", categoryId: category, status: "overdue", today }),
  ).toEqual([entries[1]]);
});
test("interpreta parâmetros válidos e ignora valores inválidos ou repetidos", () => {
  expect(
    parseTransactionFilters(
      { q: " café ", tipo: "transfer", conta: account, categoria: category, status: "overdue" },
      today,
    ),
  ).toEqual({
    q: "café",
    kind: "transfer",
    accountId: account,
    categoryId: category,
    status: "overdue",
    today,
  });
  expect(
    parseTransactionFilters(
      { q: ["x", "y"], tipo: "other", conta: "bad", categoria: [category], status: "bad" },
      today,
    ),
  ).toEqual({ today });
});
