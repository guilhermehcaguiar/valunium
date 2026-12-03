export type CategoryKind = "income" | "expense";

export interface CategoryNode {
  id: string;
  name: string;
  kind: CategoryKind;
  parentId: string | null;
  sortOrder: number;
  icon?: string | null;
  color?: string | null;
  archived?: boolean;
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
export function canCreateCategory(input: {
  kind: CategoryKind;
  parent: CategoryNode | null;
}): Check {
  const { kind, parent } = input;
  if (!parent) return { ok: true };
  if (parent.parentId !== null) {
    return { ok: false, reason: "Subcategorias não podem ter subcategorias." };
  }
  if (parent.archived) {
    return {
      ok: false,
      reason: "Não é possível criar uma subcategoria em uma categoria arquivada.",
    };
  }
  if (parent.kind !== kind) {
    return { ok: false, reason: "A subcategoria deve ser do mesmo tipo da categoria." };
  }
  return { ok: true };
}

export type MergeCategory = Pick<CategoryNode, "id" | "kind" | "parentId">;

/** Valida a relação entre categorias e a profundidade resultante ao mesclar. */
export function planMerge(input: {
  source: MergeCategory;
  target: MergeCategory;
  sourceChildren: readonly MergeCategory[];
}): Check {
  const { source, target, sourceChildren } = input;
  if (source.id === target.id)
    return { ok: false, reason: "Escolha uma categoria de destino diferente." };
  if (source.kind !== target.kind)
    return { ok: false, reason: "As categorias devem ser do mesmo tipo." };
  if (source.parentId === target.id || target.parentId === source.id) {
    return { ok: false, reason: "Não é possível mesclar categorias relacionadas." };
  }
  if (sourceChildren.some((child) => child.id === target.id || child.parentId === target.id)) {
    return { ok: false, reason: "Não é possível mesclar categorias relacionadas." };
  }
  if (sourceChildren.length > 0 && target.parentId !== null) {
    return {
      ok: false,
      reason: "Uma categoria com subcategorias não pode ser mesclada em uma subcategoria.",
    };
  }
  return { ok: true };
}
