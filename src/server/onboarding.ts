import "server-only";
import { eq, sql } from "drizzle-orm";
import { cache } from "react";
import { DEFAULT_CATEGORIES } from "@/domain/categories/defaults";
import { asUser, withUser } from "@/server/db";
import { categories } from "@/server/db/schema";

/**
 * Garante que o usuário tem o conjunto padrão de categorias. Idempotente e seguro
 * contra concorrência (advisory lock por usuário). Roda no primeiro acesso ao app,
 * o que funciona também em dev local, sem depender de webhook.
 */
export const ensureUserSetup = cache(async (userId: string): Promise<void> => {
  const existing = await asUser(userId, (db) =>
    db.select({ id: categories.id }).from(categories).where(eq(categories.userId, userId)).limit(1),
  );
  if (existing.length > 0) return;

  await withUser(userId, async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const again = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.userId, userId))
      .limit(1);
    if (again.length > 0) return;

    for (const [order, def] of DEFAULT_CATEGORIES.entries()) {
      const [parent] = await tx
        .insert(categories)
        .values({
          userId,
          name: def.name,
          kind: def.kind,
          icon: def.icon,
          color: def.color,
          sortOrder: order,
        })
        .returning({ id: categories.id });
      if (def.children?.length) {
        await tx.insert(categories).values(
          def.children.map((name, i) => ({
            userId,
            name,
            kind: def.kind,
            parentId: parent.id,
            color: def.color,
            sortOrder: i,
          })),
        );
      }
    }
  });
});
