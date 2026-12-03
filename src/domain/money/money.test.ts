import { describe, expect, it } from "vitest";
import {
  add,
  formatMoney,
  isNegative,
  money,
  negate,
  parseBRL,
  split,
  subtract,
  sum,
  toInputText,
} from "./money";

describe("money", () => {
  it("cria valor em centavos com BRL por padrão", () => {
    expect(money(1050)).toEqual({ amount: 1050, currency: "BRL" });
  });

  it("rejeita valores não inteiros", () => {
    expect(() => money(10.5)).toThrow(/centavos/);
    expect(() => money(Number.NaN)).toThrow();
  });

  it("rejeita valores acima do inteiro seguro", () => {
    expect(() => money(Number.MAX_SAFE_INTEGER + 1)).toThrow();
  });
});

describe("aritmética", () => {
  it("soma e subtrai sem erro de ponto flutuante", () => {
    expect(add(money(10), money(20))).toEqual(money(30));
    expect(subtract(money(100), money(250))).toEqual(money(-150));
  });

  it("não mistura moedas", () => {
    expect(() => add(money(1), money(1, "USD"))).toThrow(/moeda/);
  });

  it("soma uma lista, com zero para lista vazia", () => {
    expect(sum([money(1), money(2), money(3)])).toEqual(money(6));
    expect(sum([])).toEqual(money(0));
  });

  it("nega e detecta negativo", () => {
    expect(negate(money(500))).toEqual(money(-500));
    expect(isNegative(money(-1))).toBe(true);
    expect(isNegative(money(0))).toBe(false);
  });
});

describe("split (parcelamento)", () => {
  it("divide igualmente quando é exato", () => {
    expect(split(money(1000), 4)).toEqual([money(250), money(250), money(250), money(250)]);
  });

  it("coloca o resto de centavos na primeira parcela", () => {
    expect(split(money(1000), 3)).toEqual([money(334), money(333), money(333)]);
  });

  it("preserva o total", () => {
    const parts = split(money(99_999), 7);
    expect(sum(parts)).toEqual(money(99_999));
  });

  it("rejeita número de parcelas inválido", () => {
    expect(() => split(money(100), 0)).toThrow();
    expect(() => split(money(100), 1.5)).toThrow();
  });
});

describe("formatação e parsing pt-BR", () => {
  const plain = (s: string) => s.replace(/\s/g, " ");

  it("formata em reais", () => {
    expect(plain(formatMoney(money(123456)))).toBe("R$ 1.234,56");
    expect(plain(formatMoney(money(-5)))).toBe("-R$ 0,05");
  });

  it("formata valores grandes sem perder centavos", () => {
    expect(plain(formatMoney(money(Number.MAX_SAFE_INTEGER)))).toBe("R$ 90.071.992.547.409,91");
    expect(plain(formatMoney(money(-Number.MAX_SAFE_INTEGER)))).toBe("-R$ 90.071.992.547.409,91");
  });

  it("formata textos de edição sem símbolo de moeda", () => {
    expect(toInputText(Number.MAX_SAFE_INTEGER)).toBe("90.071.992.547.409,91");
    expect(toInputText(-Number.MAX_SAFE_INTEGER)).toBe("-90.071.992.547.409,91");
    expect(toInputText(0)).toBe("0,00");
    expect(toInputText(1)).toBe("0,01");
    expect(toInputText(-5)).toBe("-0,05");
  });

  it("interpreta entradas digitadas pelo usuário", () => {
    expect(parseBRL("1.234,56")).toBe(123456);
    expect(parseBRL("R$ 58,9")).toBe(5890);
    expect(parseBRL("45")).toBe(4500);
    expect(parseBRL("0,01")).toBe(1);
    expect(parseBRL("-12,30")).toBe(-1230);
  });

  it("rejeita entradas inválidas", () => {
    expect(() => parseBRL("")).toThrow();
    expect(() => parseBRL("abc")).toThrow();
    expect(() => parseBRL("1,234")).toThrow();
  });
});
