import { createHash } from "node:crypto";
export function normalizeDescription(description: string): string {
  return description
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}
export function dedupeKey(
  accountId: string,
  date: string,
  amount: number,
  description: string,
): string {
  return createHash("sha256")
    .update(JSON.stringify([accountId, date, amount, normalizeDescription(description)]))
    .digest("hex");
}
export function matchRule(
  description: string,
  rules: { pattern: string; categoryId: string }[],
): string | null {
  const normalized = normalizeDescription(description);
  return rules.find((rule) => rule.pattern === normalized)?.categoryId ?? null;
}
export type DedupeEntry = { externalId: string | null; hash: string };
export function isDuplicate(entry: DedupeEntry, existing: DedupeEntry[]): boolean {
  return existing.some((other) =>
    entry.externalId && other.externalId
      ? entry.externalId === other.externalId
      : entry.hash === other.hash,
  );
}
