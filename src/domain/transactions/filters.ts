import type { EntryKind, EntryStatus } from "@/domain/balance/balance";

export type TransactionFilters = {
  today: string;
  q?: string;
  kind?: "income" | "expense" | "transfer";
  accountId?: string;
  categoryId?: string;
  status?: "posted" | "scheduled" | "overdue";
};

type FilterableEntry = {
  kind: EntryKind;
  status: EntryStatus;
  date: string;
  description: string;
  accountId: string;
  categoryId: string | null;
  categoryParentId: string | null;
  transferSourceId: string | null;
  transferDestinationId: string | null;
};

type SearchParams = Record<string, string | string[] | undefined>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseTransactionFilters(params: SearchParams, today: string): TransactionFilters {
  const result: TransactionFilters = { today };
  if (typeof params.q === "string" && params.q.trim()) result.q = params.q.trim();
  if (params.tipo === "income" || params.tipo === "expense" || params.tipo === "transfer")
    result.kind = params.tipo;
  if (typeof params.conta === "string" && uuid.test(params.conta)) result.accountId = params.conta;
  if (typeof params.categoria === "string" && uuid.test(params.categoria))
    result.categoryId = params.categoria;
  if (params.status === "posted" || params.status === "scheduled" || params.status === "overdue")
    result.status = params.status;
  return result;
}

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function filterTransactions<T extends FilterableEntry>(
  entries: readonly T[],
  filters: TransactionFilters,
): T[] {
  return entries.filter((entry) => {
    if (
      filters.q &&
      (entry.kind.startsWith("adjustment_") ||
        !normalize(entry.description).includes(normalize(filters.q)))
    )
      return false;
    if (filters.kind === "income" && entry.kind !== "income") return false;
    if (filters.kind === "expense" && entry.kind !== "expense" && entry.kind !== "refund")
      return false;
    if (
      filters.kind === "transfer" &&
      entry.kind !== "transfer_in" &&
      entry.kind !== "transfer_out"
    )
      return false;
    if (
      filters.accountId &&
      ![entry.accountId, entry.transferSourceId, entry.transferDestinationId].includes(
        filters.accountId,
      )
    )
      return false;
    if (
      filters.categoryId &&
      entry.categoryId !== filters.categoryId &&
      entry.categoryParentId !== filters.categoryId
    )
      return false;
    if (
      filters.status === "overdue" &&
      (entry.status !== "scheduled" || entry.date >= filters.today)
    )
      return false;
    if (filters.status && filters.status !== "overdue" && entry.status !== filters.status)
      return false;
    return true;
  });
}
