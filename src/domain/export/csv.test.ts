import { describe, expect, it } from "vitest";
import { escapeCsvCell, serializeCsv, serializeJson } from "./csv";

describe("exportação", () => {
  it("neutraliza fórmulas e escapa separadores, aspas e quebras de linha", () => {
    for (const value of ["=1+1", "+1", "-1", "@cmd", "\tcmd", "\rcmd"]) {
      expect(escapeCsvCell(value)).toBe(`"'${value}"`);
    }
    expect(escapeCsvCell('a;"b"\nlinha')).toBe('"a;""b""\nlinha"');
  });
  it("serializa colunas monetárias sem ponto flutuante e preserva campos vazios", () => {
    expect(
      serializeCsv(
        ["name", "amount", "currency"],
        [{ name: "=teste", amount: -123456, currency: "BRL" }],
        ["amount"],
      ),
    ).toBe(
      '"name";"amount_centavos";"amount_reais";"currency"\r\n"\'=teste";"\'-123456";"\'-1.234,56";"BRL"\r\n',
    );
    expect(serializeCsv(["name"], [], [])).toBe('"name"\r\n');
  });
  it("serializa JSON com datas e centavos", () => {
    expect(
      JSON.parse(
        serializeJson({
          contas: [{ amount: 123, currency: "BRL", date: new Date("2026-01-01T00:00:00Z") }],
        }),
      ),
    ).toEqual({ contas: [{ amount: 123, currency: "BRL", date: "2026-01-01T00:00:00.000Z" }] });
  });
});
