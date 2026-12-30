import { civilDate, parseAmount, type ImportRow } from "./ofx";
export type CsvMapping = { date: string; description: string; amount: string };
export const nubankLayout: CsvMapping = { date: "date", description: "title", amount: "amount" };
function rows(text: string, separator: string): string[][] {
  const result: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && !field) quoted = true;
    else if (c === separator) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(Boolean)) result.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("CSV inválido");
  row.push(field);
  if (row.some(Boolean)) result.push(row);
  return result;
}
export function parseCsv(text: string, mapping: CsvMapping): ImportRow[] {
  text = text.replace(/^\uFEFF/, "");
  const comma = rows(text, ","),
    semicolon = rows(text, ";");
  const data = semicolon[0]?.length > comma[0]?.length ? semicolon : comma;
  const header = data.shift()?.map((v) => v.trim());
  if (!header) throw new Error("CSV vazio");
  const indexes = [mapping.date, mapping.description, mapping.amount].map((name) =>
    header.indexOf(name),
  );
  if (indexes.some((i) => i < 0)) throw new Error("Colunas não encontradas");
  if (!data.length) throw new Error("Nenhum lançamento CSV encontrado");
  return data.map((row) => {
    const rawDate = row[indexes[0]]?.trim() ?? "";
    const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(rawDate);
    const date = civilDate(br ? `${br[3]}-${br[2]}-${br[1]}` : rawDate);
    const description = row[indexes[1]]?.trim();
    if (!description || description.length > 500) throw new Error("Descrição inválida");
    return { date, description, amount: -parseAmount(row[indexes[2]] ?? ""), externalId: null };
  });
}
