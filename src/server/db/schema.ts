import { sql } from "drizzle-orm";
import {
  bigint,
  char,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  foreignKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/*
 * Toda tabela de dados do usuário tem `user_id` (ID do Clerk) e índice começando por ele.
 * Valores monetários: bigint em centavos + currency (ADR-0004). Saldo nunca é armazenado.
 */

export const accountType = pgEnum("account_type", [
  "checking",
  "savings",
  "wallet",
  "credit_card",
  "investment",
]);
export const categoryKind = pgEnum("category_kind", ["income", "expense"]);
export const entryKind = pgEnum("entry_kind", [
  "income",
  "expense",
  "transfer_in",
  "transfer_out",
  "adjustment_in",
  "adjustment_out",
]);
export const entryStatus = pgEnum("entry_status", ["posted", "scheduled"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

const cents = (name: string) => bigint(name, { mode: "number" });

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    type: accountType("type").notNull(),
    currency: char("currency", { length: 3 }).notNull().default("BRL"),
    initialBalance: cents("initial_balance").notNull().default(0),
    color: text("color"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("accounts_user_idx").on(t.userId),
    uniqueIndex("accounts_id_user_id_unique").on(t.id, t.userId),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    kind: categoryKind("kind").notNull(),
    parentId: uuid("parent_id"),
    icon: text("icon"),
    color: text("color"),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("categories_user_idx").on(t.userId, t.kind),
    index("categories_parent_idx").on(t.parentId),
    uniqueIndex("categories_id_user_id_unique").on(t.id, t.userId),
    foreignKey({
      name: "categories_parent_user_id_fkey",
      columns: [t.parentId, t.userId],
      foreignColumns: [t.id, t.userId],
    }).onDelete("restrict"),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    accountId: uuid("account_id").notNull(),
    categoryId: uuid("category_id"),
    kind: entryKind("kind").notNull(),
    status: entryStatus("status").notNull().default("posted"),
    /** Sempre positivo; o sinal vem de `kind`. */
    amount: cents("amount").notNull(),
    currency: char("currency", { length: 3 }).notNull().default("BRL"),
    /** Data civil em America/Sao_Paulo (sem hora). */
    date: date("date", { mode: "string" }).notNull(),
    description: text("description").notNull(),
    notes: text("notes"),
    /** Liga os dois lados de uma transferência. */
    transferGroupId: uuid("transfer_group_id"),
    /** Série de recorrência ou parcelamento (ADR-0007). */
    seriesId: uuid("series_id"),
    seriesIndex: integer("series_index"),
    ...timestamps,
  },
  (t) => [
    index("transactions_user_date_idx").on(t.userId, t.date),
    index("transactions_account_idx").on(t.accountId, t.date),
    index("transactions_category_idx").on(t.userId, t.categoryId),
    index("transactions_transfer_idx").on(t.transferGroupId),
    check("transactions_amount_positive", sql`${t.amount} > 0`),
    foreignKey({
      name: "transactions_account_user_id_fkey",
      columns: [t.accountId, t.userId],
      foreignColumns: [accounts.id, accounts.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_category_user_id_fkey",
      columns: [t.categoryId, t.userId],
      foreignColumns: [categories.id, categories.userId],
    }).onDelete("restrict"),
  ],
);

export type Account = typeof accounts.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
