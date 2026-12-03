import { expect, it } from "vitest";
import { money } from "@/domain/money/money";
import { projectedBalance } from "./projection";

it("inclui previstos atrasados e até o fim do mês, sem duplicar efetivados", () => {
  expect(
    projectedBalance(
      money(10000, "BRL"),
      [
        { kind: "expense", status: "scheduled", amount: money(1000, "BRL"), date: "2026-02-01" },
        { kind: "income", status: "scheduled", amount: money(500, "BRL"), date: "2026-03-31" },
        { kind: "income", status: "scheduled", amount: money(2000, "BRL"), date: "2026-04-01" },
        { kind: "expense", status: "posted", amount: money(300, "BRL"), date: "2026-03-01" },
      ],
      "2026-03",
    ),
  ).toEqual(money(9500, "BRL"));
});
