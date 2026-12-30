import { describe, expect, it } from "vitest";
import { parseOfx, decodeImport } from "./ofx";
import { parseCsv } from "./csv";
import { dedupeKey, isDuplicate, matchRule, normalizeDescription } from "./rules";

describe("importação", () => {
  it("lê OFX SGML e XML sem arredondar valores", () => {
    const row =
      "<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20450103120000[-3:BRT]<TRNAMT>-12.34<FITID>abc<MEMO>Mercado</STMTTRN>";
    expect(parseOfx(row)[0]).toMatchObject({
      date: "2045-01-03",
      amount: -1234,
      externalId: "abc",
      description: "Mercado",
    });
    expect(
      parseOfx(
        "<STMTTRN><DTPOSTED>20450103</DTPOSTED><TRNAMT>1.01</TRNAMT><FITID>x</FITID><NAME>Loja &amp; Cia</NAME></STMTTRN>",
      )[0],
    ).toMatchObject({ amount: 101, description: "Loja & Cia" });
    expect(() =>
      parseOfx("<STMTTRN><DTPOSTED>20450230<TRNAMT>1.00<NAME>Teste</STMTTRN>"),
    ).toThrow();
  });
  it("aceita valores inteiros seguros acima de 32 bits", () => {
    expect(
      parseOfx("<STMTTRN><DTPOSTED>20450103<TRNAMT>999999999.99<NAME>E2E</STMTTRN>")[0].amount,
    ).toBe(99999999999);
  });
  it("decodifica arquivos brasileiros", () =>
    expect(decodeImport(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe("café"));
  it("lê CSV citado, ponto e vírgula e mapeamento", () => {
    expect(
      parseCsv('data;nome;valor\n03/01/2045;"Loja; Centro";12,34', {
        date: "data",
        description: "nome",
        amount: "valor",
      })[0],
    ).toMatchObject({ date: "2045-01-03", description: "Loja; Centro", amount: -1234 });
    expect(
      parseCsv('date,title,amount\n2045-01-03,"Loja, teste",10.01', {
        date: "date",
        description: "title",
        amount: "amount",
      })[0].amount,
    ).toBe(-1001);
  });
  it("prioriza FITID e só usa hash como fallback", () => {
    const existing = [
      { externalId: "a", hash: "same" },
      { externalId: null, hash: "legacy" },
    ];
    expect(isDuplicate({ externalId: "a", hash: "different" }, existing)).toBe(true);
    expect(isDuplicate({ externalId: "b", hash: "same" }, existing)).toBe(false);
    expect(isDuplicate({ externalId: null, hash: "same" }, existing)).toBe(true);
    expect(isDuplicate({ externalId: "c", hash: "legacy" }, existing)).toBe(true);
  });
  it("normaliza e combina descrições e chaves", () => {
    expect(normalizeDescription("  CAFÉ   Loja ")).toBe("cafe loja");
    expect(dedupeKey("conta", "2045-01-03", -100, "CAFÉ")).toBe(
      dedupeKey("conta", "2045-01-03", -100, "cafe"),
    );
    expect(matchRule("CAFÉ Loja", [{ pattern: "cafe loja", categoryId: "c" }])).toBe("c");
  });
});
