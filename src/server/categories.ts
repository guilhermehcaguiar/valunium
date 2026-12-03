import "server-only";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { buildCategoryTree, canCreateCategory, type CategoryKind } from "@/domain/categories/tree";
import { db } from "@/server/db";
import { categories } from "@/server/db/schema";

export async function listCategoryTree(userId: string, kind?: CategoryKind) {
  const rows = await db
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
    );
  return buildCategoryTree(rows);
}

export const categoryName = z.string().trim().min(1, "Informe um nome.").max(40, "Use até 40 caracteres.");

type Result = { ok: true } | { ok: false; message: string };

export async function createCategory(
  userId: string,
  input: { name: string; kind: CategoryKind; parentId: string | null },
): Promise<Result> {
  let parent = null;
  if (input.parentId) {
    [parent] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, input.parentId), eq(categories.userId, userId)));
    if (!parent) return { ok: false, message: "Categoria não encontrada." };
  }
  const check = canCreateCategory({ kind: input.kind, parent });
  if (!check.ok) return { ok: false, message: check.reason };

  await db.insert(categories).values({
    userId,
    name: input.name,
    kind: input.kind,
    parentId: parent?.id ?? null,
    color: parent?.color ?? null,
    sortOrder: 1000,
  });
  return { ok: true };
}

export async function renameCategory(userId: string, id: string, name: string): Promise<Result> {
  const res = await db
    .update(categories)
    .set({ name })
    .where(and(eq(categories.id, id), eq(categories.userId, userId)))
    .returning({ id: categories.id });
  return res.length ? { ok: true } : { ok: false, message: "Categoria não encontrada." };
}

/** Arquiva a categoria e suas subcategorias. Lançamentos existentes mantêm a referência. */
export async function archiveCategory(userId: string, id: string): Promise<Result> {
  const res = await db
    .update(categories)
    .set({ archivedAt: new Date() })
    .where(
      and(eq(categories.userId, userId), or(eq(categories.id, id), eq(categories.parentId, id))),
    )
    .returning({ id: categories.id });
  return res.length ? { ok: true } : { ok: false, message: "Categoria não encontrada." };
}
