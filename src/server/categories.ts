import "server-only";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import {
  buildCategoryTree,
  canCreateCategory,
  planMerge,
  type CategoryKind,
} from "@/domain/categories/tree";
import { asUser, withUser } from "@/server/db";
import { categories, recurrences, transactions } from "@/server/db/schema";

export async function listCategoryTree(userId: string, kind?: CategoryKind) {
  const rows = await asUser(userId, (db) =>
    db
      .select({
        id: categories.id,
        name: categories.name,
        kind: categories.kind,
        parentId: categories.parentId,
        sortOrder: categories.sortOrder,
        icon: categories.icon,
        color: categories.color,
      })
      .from(categories)
      .where(
        and(
          eq(categories.userId, userId),
          isNull(categories.archivedAt),
          kind ? eq(categories.kind, kind) : undefined,
        ),
      ),
  );
  return buildCategoryTree(rows);
}

export const categoryName = z
  .string()
  .trim()
  .min(1, "Informe um nome.")
  .max(40, "Use até 40 caracteres.");

type Result = { ok: true } | { ok: false; message: string };

export async function createCategory(
  userId: string,
  input: { name: string; kind: CategoryKind; parentId: string | null },
): Promise<Result> {
  let parent = null;
  const parentId = input.parentId;
  if (parentId) {
    [parent] = await asUser(userId, (db) =>
      db
        .select()
        .from(categories)
        .where(and(eq(categories.id, parentId), eq(categories.userId, userId))),
    );
    if (!parent) return { ok: false, message: "Categoria não encontrada." };
  }
  const check = canCreateCategory({
    kind: input.kind,
    parent: parent ? { ...parent, archived: parent.archivedAt !== null } : null,
  });
  if (!check.ok) return { ok: false, message: check.reason };

  await asUser(userId, (db) =>
    db.insert(categories).values({
      userId,
      name: input.name,
      kind: input.kind,
      parentId: parent?.id ?? null,
      color: parent?.color ?? null,
      sortOrder: 1000,
    }),
  );
  return { ok: true };
}

export async function renameCategory(userId: string, id: string, name: string): Promise<Result> {
  const res = await asUser(userId, (db) =>
    db
      .update(categories)
      .set({ name })
      .where(and(eq(categories.id, id), eq(categories.userId, userId)))
      .returning({ id: categories.id }),
  );
  return res.length ? { ok: true } : { ok: false, message: "Categoria não encontrada." };
}

/** Arquiva a categoria e suas subcategorias. Lançamentos existentes mantêm a referência. */
export async function archiveCategory(userId: string, id: string): Promise<Result> {
  const res = await asUser(userId, (db) =>
    db
      .update(categories)
      .set({ archivedAt: new Date() })
      .where(
        and(eq(categories.userId, userId), or(eq(categories.id, id), eq(categories.parentId, id))),
      )
      .returning({ id: categories.id }),
  );
  return res.length ? { ok: true } : { ok: false, message: "Categoria não encontrada." };
}

/** Categorias ativas que podem ser destino de uma mesclagem. */
export async function listMergeTargets(userId: string) {
  return asUser(userId, (db) =>
    db
      .select({
        id: categories.id,
        name: categories.name,
        kind: categories.kind,
        parentId: categories.parentId,
      })
      .from(categories)
      .where(and(eq(categories.userId, userId), isNull(categories.archivedAt))),
  );
}

/**
 * Mescla a categoria de origem no destino: move lançamentos e subcategorias ativas
 * para o destino e arquiva a origem, numa única transação.
 */
export async function mergeCategories(
  userId: string,
  sourceId: string,
  targetId: string,
): Promise<Result> {
  return withUser(userId, async (tx) => {
    const rows = await tx
      .select({
        id: categories.id,
        kind: categories.kind,
        parentId: categories.parentId,
        archivedAt: categories.archivedAt,
      })
      .from(categories)
      .where(and(eq(categories.userId, userId), inArray(categories.id, [sourceId, targetId])))
      .for("update");
    const source = rows.find((row) => row.id === sourceId);
    const target = rows.find((row) => row.id === targetId);
    if (!source || !target || source.archivedAt || target.archivedAt) {
      return { ok: false, message: "Escolha duas categorias ativas." };
    }

    const children = await tx
      .select({ id: categories.id, kind: categories.kind, parentId: categories.parentId })
      .from(categories)
      .where(
        and(
          eq(categories.userId, userId),
          eq(categories.parentId, sourceId),
          isNull(categories.archivedAt),
        ),
      )
      .for("update");
    const plan = planMerge({ source, target, sourceChildren: children });
    if (!plan.ok) return { ok: false, message: plan.reason };

    // Regras de recorrência também: senão os próximos previstos nasceriam na categoria arquivada.
    await tx
      .update(recurrences)
      .set({ categoryId: targetId })
      .where(and(eq(recurrences.userId, userId), eq(recurrences.categoryId, sourceId)));
    await tx
      .update(transactions)
      .set({ categoryId: targetId })
      .where(and(eq(transactions.userId, userId), eq(transactions.categoryId, sourceId)));
    if (children.length) {
      await tx
        .update(categories)
        .set({ parentId: targetId })
        .where(
          and(
            eq(categories.userId, userId),
            inArray(
              categories.id,
              children.map((child) => child.id),
            ),
          ),
        );
    }
    await tx
      .update(categories)
      .set({ archivedAt: new Date() })
      .where(and(eq(categories.id, sourceId), eq(categories.userId, userId)));
    return { ok: true };
  });
}
