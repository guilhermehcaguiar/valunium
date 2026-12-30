import { describe, expect, it } from "vitest";
import { occurrences, materializationPlan, addMonths } from "./recurrences";

describe("recorrências", () => {
  it("mantém a âncora mensal e limita ao fim do mês", () => {
    expect(
      occurrences(
        { startDate: "2024-01-31", endDate: null, frequency: "monthly", interval: 1 },
        "2024-04-30",
      ).map((x) => x.date),
    ).toEqual(["2024-01-31", "2024-02-29", "2024-03-31", "2024-04-30"]);
    expect(addMonths("2025-01-31", 1)).toBe("2025-02-28");
  });
  it("respeita intervalo, fim e horizonte para frequências semanais e anuais", () => {
    expect(
      occurrences(
        { startDate: "2024-02-29", endDate: "2028-02-28", frequency: "yearly", interval: 1 },
        "2030-01-01",
      ).map((x) => x.date),
    ).toEqual(["2024-02-29", "2025-02-28", "2026-02-28", "2027-02-28"]);
    expect(
      occurrences(
        { startDate: "2026-01-01", endDate: null, frequency: "weekly", interval: 2 },
        "2026-02-01",
      ).map((x) => x.date),
    ).toEqual(["2026-01-01", "2026-01-15", "2026-01-29"]);
  });
  it("materializa apenas após o horizonte anterior sem recriar item excluído", () => {
    const rule = {
      startDate: "2026-01-31",
      endDate: null,
      frequency: "monthly" as const,
      interval: 1,
    };
    expect(materializationPlan(rule, "2026-04-30", null).map((x) => x.seriesIndex)).toEqual([
      0, 1, 2, 3,
    ]);
    expect(materializationPlan(rule, "2026-04-30", "2026-03-31").map((x) => x.seriesIndex)).toEqual(
      [3],
    );
    expect(materializationPlan(rule, "2026-04-30", "2026-04-30")).toEqual([]);
  });
});

it("limita a data inicial aos últimos 31 dias civis", async () => {
  const { isRecentStartDate } = await import("./recurrences");
  expect(isRecentStartDate("2026-02-01", "2026-03-04")).toBe(true);
  expect(isRecentStartDate("2026-01-31", "2026-03-04")).toBe(false);
});

it("classifica previstos atrasados e dos próximos sete dias", async () => {
  const { scheduledUrgency } = await import("./recurrences");
  expect(scheduledUrgency("2026-03-03", "2026-03-04")).toBe("overdue");
  expect(scheduledUrgency("2026-03-11", "2026-03-04")).toBe("upcoming");
  expect(scheduledUrgency("2026-03-12", "2026-03-04")).toBe(null);
});

it("aceita confirmação apenas em data civil até hoje", async () => {
  const { isValidConfirmationDate } = await import("./recurrences");
  expect(isValidConfirmationDate("2026-03-04", "2026-03-04")).toBe(true);
  expect(isValidConfirmationDate("2026-03-03", "2026-03-04")).toBe(true);
  expect(isValidConfirmationDate("2026-03-05", "2026-03-04")).toBe(false);
  expect(isValidConfirmationDate("2026-02-30", "2026-03-04")).toBe(false);
});

it("descreve a frequência em português", async () => {
  const { frequencyLabel } = await import("./recurrences");
  expect(frequencyLabel("monthly", 1)).toBe("Mensal");
  expect(frequencyLabel("monthly", 3)).toBe("A cada 3 meses");
  expect(frequencyLabel("weekly", 1)).toBe("Semanal");
  expect(frequencyLabel("weekly", 2)).toBe("A cada 2 semanas");
  expect(frequencyLabel("yearly", 1)).toBe("Anual");
  expect(frequencyLabel("yearly", 2)).toBe("A cada 2 anos");
});

it("permite recorrência de despesa em cartão, mas não receita", async () => {
  const { isRecurrenceAccountKindAllowed } = await import("./recurrences");
  expect(isRecurrenceAccountKindAllowed("credit_card", "expense")).toBe(true);
  expect(isRecurrenceAccountKindAllowed("credit_card", "income")).toBe(false);
  expect(isRecurrenceAccountKindAllowed("checking", "income")).toBe(true);
});
