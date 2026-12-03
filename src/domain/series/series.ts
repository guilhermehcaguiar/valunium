export type SeriesScope = "this" | "this_and_following" | "all";
export type SeriesItem = { index: number; status: "scheduled" | "posted" };

export function recurrenceEndDate(
  firstExcludedDate: string,
  previousEndDate: string | null,
): string {
  const date = new Date(`${firstExcludedDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  const endDate = date.toISOString().slice(0, 10);
  return previousEndDate && previousEndDate < endDate ? previousEndDate : endDate;
}

export function selectSeriesItems<T extends SeriesItem>(
  items: readonly T[],
  index: number,
  scope: SeriesScope,
  includePosted: boolean,
): { selected: T[]; protected: T[] } {
  const inScope = items.filter(
    (item) => scope === "all" || (scope === "this" ? item.index === index : item.index >= index),
  );
  return {
    selected: inScope.filter((item) => includePosted || item.status !== "posted"),
    protected: inScope.filter((item) => !includePosted && item.status === "posted"),
  };
}

export function selectInstallments<T extends SeriesItem & { closingDate: string }>(
  items: readonly T[],
  index: number,
  scope: SeriesScope,
  today: string,
  includePosted: boolean,
  confirmed: boolean,
): { selected: T[]; protected: T[] } {
  const inScope = items.filter(
    (item) => scope === "all" || (scope === "this" ? item.index === index : item.index >= index),
  );
  return {
    selected: inScope.filter(
      (item) =>
        (includePosted || item.status !== "posted") && (confirmed || item.closingDate > today),
    ),
    protected: inScope.filter(
      (item) =>
        (!includePosted && item.status === "posted") || (!confirmed && item.closingDate <= today),
    ),
  };
}
