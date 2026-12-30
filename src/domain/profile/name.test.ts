import { describe, expect, it } from "vitest";
import { parsePersonName } from "./name";

describe("parsePersonName", () => {
  it("limpa espaços e aceita sobrenome opcional", () => {
    expect(parsePersonName("  Guilherme  ", "  Aguiar   Souza ")).toEqual({
      ok: true,
      firstName: "Guilherme",
      lastName: "Aguiar Souza",
    });
    expect(parsePersonName("Ana", "")).toEqual({ ok: true, firstName: "Ana", lastName: null });
  });

  it("exige o nome", () => {
    expect(parsePersonName("   ", "Silva")).toEqual({ ok: false, error: "Informe seu nome." });
  });

  it("recusa nomes longos demais", () => {
    expect(parsePersonName("a".repeat(61), "")).toEqual({
      ok: false,
      error: "Use no máximo 60 caracteres.",
    });
    expect(parsePersonName("Ana", "b".repeat(61))).toEqual({
      ok: false,
      error: "Use no máximo 60 caracteres.",
    });
  });

  it("recusa caracteres de controle e endereços", () => {
    expect(parsePersonName("Ana\u0000", "")).toMatchObject({ ok: false });
    expect(parsePersonName("https://exemplo.com", "")).toMatchObject({ ok: false });
  });
});
