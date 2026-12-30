export function escapeCsvCell(value: unknown): string {
  let text = value == null ? "" : value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function reais(value: unknown): string {
  if (value == null) return "";
  const cents = BigInt(String(value));
  const negative = cents < BigInt(0);
  const digits = (negative ? -cents : cents).toString().padStart(3, "0");
  const whole = digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${whole},${digits.slice(-2)}`;
}

export function serializeCsv(columns: string[], rows: object[], moneyColumns: string[]): string {
  const monetary = new Set(moneyColumns);
  const headers = columns.flatMap((column) =>
    monetary.has(column) ? [`${column}_centavos`, `${column}_reais`] : [column],
  );
  const lines = rows.map((row) => {
    const record = row as Record<string, unknown>;
    return columns
      .flatMap((column) =>
        monetary.has(column) ? [record[column], reais(record[column])] : [record[column]],
      )
      .map(escapeCsvCell)
      .join(";");
  });
  return [headers.map(escapeCsvCell).join(";"), ...lines].join("\r\n") + "\r\n";
}

export function serializeJson(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, item) => (typeof item === "bigint" ? item.toString() : item),
    2,
  );
}
