import { expect, test } from "vitest";
import { civilToday, dayLabel, formatDate, isCivilDate, monthRange, shiftMonth } from "./dates";

test("usa a data civil de São Paulo e rotula dias sem depender do fuso do servidor", () => {
  const today = civilToday(new Date("2027-01-01T02:59:59Z"));
  expect(today).toBe("2026-12-31");
  expect(dayLabel(today, today)).toBe("Hoje");
  expect(dayLabel("2026-12-31", "2027-01-01")).toBe("Ontem");
  expect(dayLabel("2026-12-02", today)).toBe("2 de dezembro");
});

test("valida dias reais e calcula o intervalo do mês inclusive", () => {
  expect(isCivilDate("2026-02-29")).toBe(false);
  expect(isCivilDate("2024-02-29")).toBe(true);
  expect(isCivilDate("0000-01-01")).toBe(false);
  expect(monthRange("2024-02")).toEqual({ start: "2024-02-01", end: "2024-02-29" });
  expect(shiftMonth("2026-12", 1)).toBe("2027-01");
});

test("formata data civil em português sem alteração de fuso", () => {
  expect(formatDate("2024-02-29")).toBe("29/02/2024");
  expect(formatDate("2026-01-05")).toBe("05/01/2026");
});
