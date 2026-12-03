import { expect, test } from "vitest";
import { money } from "@/domain/money/money";
import { createTransferEntries } from "./transfers";

test("produz os dois lançamentos da transferência sem categoria", () => {
  expect(
    createTransferEntries({
      source: { id: "checking", currency: "BRL" },
      destination: { id: "savings", currency: "BRL" },
      amount: money(1250),
      date: "2026-12-03",
      description: "Reserva",
    }),
  ).toEqual([
    {
      accountId: "checking",
      kind: "transfer_out",
      amount: money(1250),
      date: "2026-12-03",
      description: "Reserva",
      categoryId: null,
    },
    {
      accountId: "savings",
      kind: "transfer_in",
      amount: money(1250),
      date: "2026-12-03",
      description: "Reserva",
      categoryId: null,
    },
  ]);
});

test("rejeita origem e destino iguais", () => {
  expect(() =>
    createTransferEntries({
      source: { id: "same", currency: "BRL" },
      destination: { id: "same", currency: "BRL" },
      amount: money(1),
      date: "2026-12-03",
      description: "x",
    }),
  ).toThrow("Origem e destino devem ser diferentes.");
});

test("rejeita moedas diferentes e valor não positivo", () => {
  const base = {
    source: { id: "a", currency: "BRL" as const },
    destination: { id: "b", currency: "BRL" as const },
    date: "2026-12-03",
    description: "x",
  };
  expect(() =>
    createTransferEntries({
      ...base,
      source: { id: "a", currency: "BRL" },
      destination: { id: "b", currency: "USD" },
      amount: money(1),
    }),
  ).toThrow("As contas devem usar a mesma moeda.");
  expect(() => createTransferEntries({ ...base, amount: money(0) })).toThrow(
    "O valor deve ser positivo.",
  );
});
