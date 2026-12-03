import { describe, expect, it } from "vitest";
import { buildCategoryTree, canCreateCategory, planMerge, type CategoryNode } from "./tree";

const row = (over: Partial<CategoryNode> & { id: string }): CategoryNode => ({
  name: over.id,
  kind: "expense",
  parentId: null,
  sortOrder: 0,
  ...over,
});

describe("planMerge", () => {
  const root = (id: string, kind: CategoryNode["kind"] = "expense") => ({
    id,
    kind,
    parentId: null,
  });
  const child = (id: string, parentId: string, kind: CategoryNode["kind"] = "expense") => ({
    id,
    kind,
    parentId,
  });

  it("permite mesclar raízes e transferir subcategorias", () => {
    expect(
      planMerge({ source: root("a"), target: root("b"), sourceChildren: [child("a1", "a")] }),
    ).toEqual({ ok: true });
  });

  it("recusa mesma categoria e tipos diferentes", () => {
    expect(planMerge({ source: root("a"), target: root("a"), sourceChildren: [] }).ok).toBe(false);
    expect(
      planMerge({ source: root("a"), target: root("b", "income"), sourceChildren: [] }).ok,
    ).toBe(false);
  });

  it("recusa ancestrais/descendentes", () => {
    expect(
      planMerge({ source: root("a"), target: child("a1", "a"), sourceChildren: [child("a1", "a")] })
        .ok,
    ).toBe(false);
    expect(planMerge({ source: child("a1", "a"), target: root("a"), sourceChildren: [] }).ok).toBe(
      false,
    );
  });

  it("recusa ultrapassar dois níveis ao mover subcategorias para subcategoria", () => {
    expect(
      planMerge({
        source: root("a"),
        target: child("b1", "b"),
        sourceChildren: [child("a1", "a")],
      }),
    ).toEqual({
      ok: false,
      reason: "Uma categoria com subcategorias não pode ser mesclada em uma subcategoria.",
    });
  });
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
    const tree = buildCategoryTree([
      row({ id: "2", name: "Saúde" }),
      row({ id: "1", name: "Educação" }),
    ]);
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
    expect(canCreateCategory({ kind: "expense", parent: row({ id: "s", parentId: "p" }) })).toEqual(
      {
        ok: false,
        reason: "Subcategorias não podem ter subcategorias.",
      },
    );
  });

  it("impede misturar receita e despesa", () => {
    expect(canCreateCategory({ kind: "income", parent: row({ id: "p" }) }).ok).toBe(false);
  });

  it("impede criar subcategoria sob categoria pai arquivada", () => {
    expect(
      canCreateCategory({ kind: "expense", parent: { ...row({ id: "p" }), archived: true } }),
    ).toEqual({
      ok: false,
      reason: "Não é possível criar uma subcategoria em uma categoria arquivada.",
    });
  });
});
