export type CategoryKind = "income" | "expense";

export interface CategoryNode {
  id: string;
  name: string;
  kind: CategoryKind;
  parentId: string | null;
  sortOrder: number;
  icon?: string | null;
  color?: string | null;
}

export interface CategoryTreeItem extends CategoryNode {
  children: CategoryNode[];
}

const byOrder = (a: CategoryNode, b: CategoryNode) =>
  a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt-BR");

/** Monta a árvore de 2 níveis (PRD §4.3). Subcategorias órfãs são descartadas. */
export function buildCategoryTree(rows: readonly CategoryNode[]): CategoryTreeItem[] {
  const parents = rows.filter((r) => r.parentId === null).sort(byOrder);
  return parents.map((p) => ({
    ...p,
    children: rows.filter((r) => r.parentId === p.id).sort(byOrder),
  }));
}

export type Check = { ok: true } | { ok: false; reason: string };

/** Regras para criar uma categoria: no máximo 2 níveis e mesmo tipo do pai. */
export function canCreateCategory(input: { kind: CategoryKind; parent: CategoryNode | null }): Check {
  const { kind, parent } = input;
  if (!parent) return { ok: true };
  if (parent.parentId !== null) {
    return { ok: false, reason: "Subcategorias não podem ter subcategorias." };
  }
  if (parent.kind !== kind) {
    return { ok: false, reason: "A subcategoria deve ser do mesmo tipo da categoria." };
  }
  return { ok: true };
}
