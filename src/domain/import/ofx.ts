export type ImportRow = {
  date: string;
  amount: number;
  description: string;
  externalId: string | null;
};

export function decodeImport(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function parseAmount(value: string): number {
  const match = /^([+-]?)(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) throw new Error("Valor inválido");
  const amount = Number(match[2]) * 100 + Number((match[3] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(amount) || amount === 0) throw new Error("Valor inválido");
  return match[1] === "-" ? -amount : amount;
}

export function civilDate(value: string): string {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(value);
  if (!m) throw new Error("Data inválida");
  const year = Number(m[1]),
    month = Number(m[2]),
    day = Number(m[3]);
  const days = [
    31,
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1])
    throw new Error("Data inválida");
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function decodeXml(value: string): string {
  const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (original, entity: string) => {
    if (!entity.startsWith("#")) return entities[entity] ?? original;
    const code =
      entity[1].toLowerCase() === "x"
        ? Number.parseInt(entity.slice(2), 16)
        : Number.parseInt(entity.slice(1), 10);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      ? String.fromCodePoint(code)
      : original;
  });
}
export function parseOfx(text: string): ImportRow[] {
  const blocks = [...text.matchAll(/<STMTTRN\b[^>]*>([\s\S]*?)<\/STMTTRN\s*>/gi)];
  if (!blocks.length) throw new Error("Nenhum lançamento OFX encontrado");
  return blocks.map((block) => {
    const field = (name: string) =>
      new RegExp(`<${name}\\b[^>]*>([^<\\r\\n]*)`, "i").exec(block[1])?.[1].trim() ?? "";
    const description = decodeXml(field("MEMO") || field("NAME"));
    if (!description || description.length > 500) throw new Error("Descrição inválida");
    return {
      date: civilDate(field("DTPOSTED").slice(0, 8)),
      amount: parseAmount(field("TRNAMT")),
      description,
      externalId: decodeXml(field("FITID")) || null,
    };
  });
}
