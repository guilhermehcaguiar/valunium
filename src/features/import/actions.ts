"use server";
import { z } from "zod";
import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { civilToday } from "@/domain/dates/dates";
import { decodeImport, parseOfx } from "@/domain/import/ofx";
import { nubankLayout, parseCsv } from "@/domain/import/csv";
import { requireUserId } from "@/server/auth";
import { confirmImport, createImport, discardImport, getLayout } from "@/server/imports";

export type ImportState = { ok: boolean; error?: string; batchId?: string };
const safeErrors = new Set([
  "Valor inválido",
  "Data inválida",
  "Descrição inválida",
  "Nenhum lançamento OFX encontrado",
  "CSV inválido",
  "CSV vazio",
  "Colunas não encontradas",
  "Nenhum lançamento CSV encontrado",
  "O arquivo deve conter entre 1 e 2000 lançamentos.",
  "Selecione uma conta compatível com o arquivo.",
  "Informe o nome e as três colunas do layout.",
  "Layout não encontrado.",
  "Selecione lançamentos válidos.",
  "Lote não encontrado.",
  "Conta indisponível.",
  "Item inválido.",
  "Um lançamento selecionado já foi importado.",
  "Escolha uma categoria válida.",
  "Cartão inválido.",
  "Confirme a alteração de fatura fechada.",
]);
function fail(error: unknown): ImportState {
  return {
    ok: false,
    error:
      error instanceof Error && safeErrors.has(error.message)
        ? error.message
        : "Não foi possível concluir a importação.",
  };
}
export async function uploadAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  await connection();
  const userId = await requireUserId();
  const input = z
    .object({
      accountId: z.uuid(),
      layoutId: z.string().max(64),
      name: z.string().trim().max(80),
      date: z.string().trim().max(100),
      description: z.string().trim().max(100),
      amount: z.string().trim().max(100),
    })
    .safeParse({
      accountId: form.get("accountId"),
      layoutId: form.get("layoutId") ?? "",
      name: form.get("layoutName") ?? "",
      date: form.get("dateColumn") ?? "",
      description: form.get("descriptionColumn") ?? "",
      amount: form.get("amountColumn") ?? "",
    });
  const file = form.get("file");
  if (
    !input.success ||
    !(file instanceof File) ||
    file.size === 0 ||
    file.size > 1024 * 1024 ||
    !/\.(ofx|csv)$/i.test(file.name)
  )
    return { ok: false, error: "Escolha uma conta e um arquivo OFX ou CSV de até 1 MB." };
  try {
    const format = file.name.toLowerCase().endsWith(".csv") ? "csv" : "ofx";
    const text = decodeImport(new Uint8Array(await file.arrayBuffer()));
    let mapping = nubankLayout;
    let layout: { name: string; mapping: typeof mapping } | undefined;
    if (format === "csv" && input.data.layoutId === "custom") {
      if (!input.data.name || !input.data.date || !input.data.description || !input.data.amount)
        throw new Error("Informe o nome e as três colunas do layout.");
      mapping = {
        date: input.data.date,
        description: input.data.description,
        amount: input.data.amount,
      };
      layout = { name: input.data.name, mapping };
    } else if (format === "csv" && input.data.layoutId && input.data.layoutId !== "nubank") {
      const id = z.uuid().parse(input.data.layoutId);
      const saved = await getLayout(userId, id);
      if (!saved) throw new Error("Layout não encontrado.");
      mapping = {
        date: saved.dateColumn,
        description: saved.descriptionColumn,
        amount: saved.amountColumn,
      };
    }
    const rows = format === "csv" ? parseCsv(text, mapping) : parseOfx(text);
    const batchId = await createImport(userId, input.data.accountId, format, rows, layout);
    revalidatePath("/importar");
    return { ok: true, batchId };
  } catch (error) {
    return fail(error);
  }
}
export async function confirmAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  const userId = await requireUserId();
  const batch = z.uuid().safeParse(form.get("batchId"));
  const ids = z.array(z.uuid()).min(1).max(2000).safeParse(form.getAll("include"));
  if (!batch.success || !ids.success)
    return { ok: false, error: "Selecione ao menos um lançamento." };
  const selected = ids.data.map((id) => ({ id, categoryId: form.get(`category-${id}`) }));
  const parsed = z.array(z.object({ id: z.uuid(), categoryId: z.uuid() })).safeParse(selected);
  if (!parsed.success) return { ok: false, error: "Escolha uma categoria para cada lançamento." };
  const closed = z.union([z.literal("true"), z.null()]).safeParse(form.get("confirmClosed"));
  if (!closed.success) return { ok: false, error: "Confirmação inválida." };
  const confirmed = closed.data === null ? false : z.literal(true).parse(closed.data === "true");
  try {
    await connection();
    await confirmImport(userId, batch.data, parsed.data, confirmed, civilToday(new Date()));
    for (const path of [
      "/importar",
      "/lancamentos",
      "/contas",
      "/faturas",
      "/painel",
      "/orcamentos",
    ])
      revalidatePath(path);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
export async function discardAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  const userId = await requireUserId();
  const id = z.uuid().safeParse(form.get("batchId"));
  if (!id.success) return { ok: false, error: "Lote inválido." };
  try {
    await discardImport(userId, id.data);
    revalidatePath("/importar");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
