import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "./defaults";

describe("DEFAULT_CATEGORIES", () => {
  it("tem categorias de receita e de despesa", () => {
    const kinds = new Set(DEFAULT_CATEGORIES.map((c) => c.kind));
    expect(kinds).toEqual(new Set(["income", "expense"]));
  });

  it("não repete nome de categoria dentro do mesmo tipo", () => {
    for (const kind of ["income", "expense"] as const) {
      const names = DEFAULT_CATEGORIES.filter((c) => c.kind === kind).map((c) => c.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it("não repete subcategoria dentro da mesma categoria", () => {
    for (const c of DEFAULT_CATEGORIES) {
      const subs = c.children ?? [];
      expect(new Set(subs).size).toBe(subs.length);
    }
  });

  it("tem no máximo 2 níveis (subcategorias são apenas nomes)", () => {
    for (const c of DEFAULT_CATEGORIES) {
      for (const s of c.children ?? []) expect(typeof s).toBe("string");
    }
  });
});
