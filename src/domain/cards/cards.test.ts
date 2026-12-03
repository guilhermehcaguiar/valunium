import { describe, expect, it } from "vitest";
import {
  selectDashboardStatements,
  statementDates,
  statementMonth,
  statementStatus,
  validateCard,
} from "./cards";

describe("cartões e faturas", () => {
  it("valida limite e dias", () => {
    expect(validateCard({ creditLimit: 1, closingDay: 31, dueDay: 1 })).toBe(true);
    for (const value of [
      { creditLimit: 0, closingDay: 10, dueDay: 17 },
      { creditLimit: 1, closingDay: 32, dueDay: 17 },
      { creditLimit: 1, closingDay: 10, dueDay: 0 },
    ])
      expect(validateCard(value)).toBe(false);
  });
  it("atribui pela data efetiva de fechamento", () => {
    expect(statementMonth("2041-01-09", 10)).toBe("2041-01");
    expect(statementMonth("2041-01-10", 10)).toBe("2041-02");
    expect(statementMonth("2041-02-28", 31)).toBe("2041-03");
    expect(statementMonth("2041-04-29", 31)).toBe("2041-04");
    expect(statementMonth("2041-04-30", 31)).toBe("2041-05");
    expect(statementMonth("2041-12-31", 31)).toBe("2042-01");
  });
  it("limita as datas e avança o vencimento quando necessário", () => {
    expect(statementDates("2041-02", 31, 31)).toEqual({
      closingDate: "2041-02-28",
      dueDate: "2041-03-31",
    });
    expect(statementDates("2041-04", 10, 17)).toEqual({
      closingDate: "2041-04-10",
      dueDate: "2041-04-17",
    });
    expect(statementDates("2041-12", 10, 10).dueDate).toBe("2042-01-10");
  });
  it("deriva o status", () => {
    expect(statementStatus("2041-01-09", "2041-01-10", 100, 100)).toBe("open");
    expect(statementStatus("2041-01-10", "2041-01-10", 100, 0)).toBe("closed");
    expect(statementStatus("2041-01-10", "2041-01-10", 100, 100)).toBe("paid");
  });
});

it("planeja parcelas com dia limitado e fatura a partir do fechamento da compra", async () => {
  const { planInstallments } = await import("./cards");
  expect(planInstallments("2041-01-31", 3, 10, { amount: 10000, currency: "BRL" })).toEqual([
    {
      date: "2041-01-31",
      referenceMonth: "2041-01",
      statementMonth: "2041-02",
      amount: { amount: 3334, currency: "BRL" },
    },
    {
      date: "2041-02-28",
      referenceMonth: "2041-02",
      statementMonth: "2041-03",
      amount: { amount: 3333, currency: "BRL" },
    },
    {
      date: "2041-03-31",
      referenceMonth: "2041-03",
      statementMonth: "2041-04",
      amount: { amount: 3333, currency: "BRL" },
    },
  ]);
});

it("calcula limite disponível somando saldo, inclusive dívida futura e saldo credor", async () => {
  const { availableLimit } = await import("./cards");
  expect(
    availableLimit({ amount: 100000, currency: "BRL" }, { amount: -35000, currency: "BRL" }),
  ).toEqual({ amount: 65000, currency: "BRL" });
  expect(
    availableLimit({ amount: 100000, currency: "BRL" }, { amount: 5000, currency: "BRL" }).amount,
  ).toBe(105000);
  expect(
    availableLimit({ amount: 100000, currency: "BRL" }, { amount: -120000, currency: "BRL" })
      .amount,
  ).toBe(-20000);
});

it("protege qualquer fatura fechada afetada e identifica pagamento parcial", async () => {
  const { requiresClosedStatementConfirmation } = await import("./cards");
  expect(requiresClosedStatementConfirmation("2041-01-10", ["2041-02-01"])).toBe(false);
  expect(requiresClosedStatementConfirmation("2041-01-10", ["2041-02-01", "2041-01-10"])).toBe(
    true,
  );
  expect(statementStatus("2041-01-10", "2041-01-10", 100, 40)).toBe("closed");
  expect(statementStatus("2041-01-09", "2041-01-10", 100, 40)).toBe("open");
});

it("painel mostra faturas fechadas não pagas e só o ciclo aberto atual de cada cartão", () => {
  const items = [
    { id: "a-dez", accountId: "a", closingDate: "2026-12-10", dueDate: "2026-12-17" },
    { id: "a-jan", accountId: "a", closingDate: "2027-01-10", dueDate: "2027-01-17" },
    { id: "a-fev", accountId: "a", closingDate: "2027-02-10", dueDate: "2027-02-17" },
    { id: "b-nov", accountId: "b", closingDate: "2026-11-05", dueDate: "2026-11-12" },
    { id: "b-mar", accountId: "b", closingDate: "2027-03-05", dueDate: "2027-03-12" },
    { id: "c-2041", accountId: "c", closingDate: "2041-01-10", dueDate: "2041-01-17" },
  ];
  // Ciclo aberto atual = o que fecha nos próximos 31 dias; ciclos distantes ficam fora.
  expect(selectDashboardStatements(items, "2026-12-15").map((s) => s.id)).toEqual([
    "b-nov",
    "a-dez",
    "a-jan",
  ]);
});
