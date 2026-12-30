import "server-only";
import { eq, getTableColumns } from "drizzle-orm";
import { asUser } from "@/server/db";
import {
  accounts,
  budgets,
  categories,
  categorizationRules,
  csvLayouts,
  goalMovements,
  goals,
  importBatches,
  importItems,
  notificationEvents,
  notificationPreferences,
  notifications,
  recurrences,
  statements,
  transactions,
} from "@/server/db/schema";
import type { ExportEntity } from "@/domain/export/entities";

const tables = {
  contas: accounts,
  categorias: categories,
  lancamentos: transactions,
  faturas: statements,
  recorrencias: recurrences,
  orcamentos: budgets,
  metas: goals,
  movimentos: goalMovements,
  notificacoes: notifications,
  preferencias: notificationPreferences,
  eventos: notificationEvents,
  importacoes: importBatches,
  itens_importados: importItems,
  regras_de_categoria: categorizationRules,
  layouts_csv: csvLayouts,
} satisfies Record<
  ExportEntity,
  | typeof accounts
  | typeof categories
  | typeof transactions
  | typeof statements
  | typeof recurrences
  | typeof budgets
  | typeof goals
  | typeof goalMovements
  | typeof notifications
  | typeof notificationPreferences
  | typeof notificationEvents
  | typeof importBatches
  | typeof importItems
  | typeof categorizationRules
  | typeof csvLayouts
>;

export async function exportTable(userId: string, entity: ExportEntity) {
  const table = tables[entity];
  const rows = await asUser(userId, (db) =>
    db.select().from(table).where(eq(table.userId, userId)),
  );
  return { columns: Object.keys(getTableColumns(table)), rows };
}

export async function exportAll(userId: string) {
  const entries = await Promise.all(
    (Object.keys(tables) as ExportEntity[]).map(
      async (entity) => [entity, (await exportTable(userId, entity)).rows] as const,
    ),
  );
  return Object.fromEntries(entries);
}
