import { describe, expect, it } from "vitest";
import { buildCategoryTree, canCreateCategory, type CategoryNode } from "./tree";

const row = (over: Partial<CategoryNode> & { id: string }): CategoryNode => ({
  name: over.id,
  kind: "expense",
  parentId: null,
  sortOrder: 0,
  ...over,
});

describe("buildCategoryTree", () => {
  it("agrupa subcategorias sob a categoria pai, respeitando a ordem", () => {
    const tree = buildCategoryTree([
      row({ id: "b", sortOrder: 2 }),
      row({ id: "a", sortOrder: 1 }),
      row({ id: "a2", parentId: "a", sortOrder: 2 }),
      row({ id: "a1", parentId: "a", sortOrder: 1 }),
    ]);
    expect(tree.map((c) => c.id)).toEqual(["a", "b"]);
    expect(tree[0].children.map((c) => c.id)).toEqual(["a1", "a2"]);
    expect(tree[1].children).toEqual([]);
  });

  it("descarta subcategorias órfãs (pai arquivado/ausente)", () => {
    const tree = buildCategoryTree([row({ id: "x", parentId: "sumiu" })]);
    expect(tree).toEqual([]);
  });

  it("desempata pela ordem alfabética em pt-BR", () => {
    const tree = buildCategoryTree([row({ id: "2", name: "Saúde" }), row({ id: "1", name: "Educação" })]);
    expect(tree.map((c) => c.name)).toEqual(["Educação", "Saúde"]);
  });
});

describe("canCreateCategory", () => {
  it("permite categoria de primeiro nível", () => {
    expect(canCreateCategory({ kind: "income", parent: null })).toEqual({ ok: true });
  });

  it("permite subcategoria de uma categoria de primeiro nível do mesmo tipo", () => {
    expect(canCreateCategory({ kind: "expense", parent: row({ id: "p" }) })).toEqual({ ok: true });
  });

  it("impede terceiro nível", () => {
    expect(canCreateCategory({ kind: "expense", parent: row({ id: "s", parentId: "p" }) })).toEqual({
      ok: false,
      reason: "Subcategorias não podem ter subcategorias.",
    });
  });

  it("impede misturar receita e despesa", () => {
    expect(canCreateCategory({ kind: "income", parent: row({ id: "p" }) }).ok).toBe(false);
  });
});
