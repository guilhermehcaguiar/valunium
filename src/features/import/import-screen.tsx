"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { FilePicker } from "./file-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatMoney, money } from "@/domain/money/money";
import type { importOptions, getImport } from "@/server/imports";
import { uploadAction, confirmAction, discardAction, type ImportState } from "./actions";

type Options = Awaited<ReturnType<typeof importOptions>>;
type Batch = Awaited<ReturnType<typeof getImport>>;
export function ImportScreen({ options, batch }: { options: Options; batch: Batch }) {
  const router = useRouter();
  const [layout, setLayout] = useState("nubank");
  const [selected, setSelected] = useState<string[]>(
    () => batch?.items.filter((i) => !i.duplicate).map((i) => i.id) ?? [],
  );
  const [uploadState, upload, uploading] = useActionState<ImportState, FormData>(
    async (s, f) => {
      const result = await uploadAction(s, f);
      if (result.ok) {
        toast.success("Lote pronto para revisão.");
        router.push(`/importar?lote=${result.batchId}`);
      }
      return result;
    },
    { ok: false },
  );
  const [confirmState, confirm, confirming] = useActionState<ImportState, FormData>(
    async (s, f) => {
      const result = await confirmAction(s, f);
      if (result.ok) {
        toast.success("Lançamentos importados.");
        router.push("/importar");
      }
      return result;
    },
    { ok: false },
  );
  const [discardState, discard, discarding] = useActionState<ImportState, FormData>(
    async (s, f) => {
      const result = await discardAction(s, f);
      if (result.ok) {
        toast.success("Lote descartado.");
        router.push("/importar");
      }
      return result;
    },
    { ok: false },
  );
  if (!batch)
    return (
      <div className="grid grid-cols-1 gap-5">
        <form action={upload} className="bg-card shadow-card grid gap-4 rounded-2xl border p-5">
          <Field>
            <FieldLabel htmlFor="account">Conta</FieldLabel>
            <Select
              name="accountId"
              items={options.accounts.map((a) => ({ value: a.id, label: a.name }))}
            >
              <SelectTrigger id="account" className="w-full">
                <SelectValue placeholder="Selecione uma conta" />
              </SelectTrigger>
              <SelectContent>
                {options.accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="file">Arquivo OFX ou CSV (até 1 MB)</FieldLabel>
            <FilePicker id="file" name="file" accept=".ofx,.csv" />
          </Field>
          <Field>
            <FieldLabel htmlFor="layout">Layout de CSV de fatura</FieldLabel>
            <Select
              name="layoutId"
              value={layout}
              onValueChange={(v) => setLayout(String(v))}
              items={[
                { value: "nubank", label: "Nubank (fatura)" },
                ...options.layouts.map((l) => ({ value: l.id, label: l.name })),
                { value: "custom", label: "Novo layout" },
              ]}
            >
              <SelectTrigger id="layout" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nubank">Nubank (fatura)</SelectItem>
                {options.layouts.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name}
                  </SelectItem>
                ))}
                <SelectItem value="custom">Novo layout</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {layout === "custom" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                ["layoutName", "Nome do layout"],
                ["dateColumn", "Coluna de data"],
                ["descriptionColumn", "Coluna de descrição"],
                ["amountColumn", "Coluna de valor"],
              ].map(([name, label]) => (
                <Field key={name}>
                  <FieldLabel htmlFor={name}>{label}</FieldLabel>
                  <Input id={name} name={name} required />
                </Field>
              ))}
            </div>
          )}
          <FieldError>{uploadState.error}</FieldError>
          <Button type="submit" disabled={uploading}>
            {uploading ? "Lendo…" : "Revisar arquivo"}
          </Button>
        </form>
        {options.batches.length > 0 && (
          <section className="bg-card shadow-card rounded-2xl border p-5">
            <h2 className="font-medium">Lotes em revisão</h2>
            <ul className="divide-y">
              {options.batches.map((b) => (
                <li key={b.id} className="py-3">
                  <Link className="underline" href={`/importar?lote=${b.id}`}>
                    Continuar revisão ·{" "}
                    {options.accounts.find((a) => a.id === b.accountId)?.name ?? "Conta"}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  return (
    <div className="grid gap-4">
      <form action={confirm} className="grid gap-4">
        <input type="hidden" name="batchId" value={batch.batch.id} />
        <ul className="bg-card shadow-card divide-y rounded-2xl border">
          {batch.items.map((item) => {
            const kind = item.amount < 0 || batch.batch.format === "csv" ? "expense" : "income";
            const categories = options.categories.filter((c) => c.kind === kind);
            return (
              <li
                key={item.id}
                className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[auto_1fr_14rem] sm:items-center"
              >
                <label className="flex items-center gap-3">
                  <Input
                    type="checkbox"
                    className="size-4"
                    name="include"
                    value={item.id}
                    checked={selected.includes(item.id)}
                    onChange={(e) =>
                      setSelected((old) =>
                        e.target.checked ? [...old, item.id] : old.filter((id) => id !== item.id),
                      )
                    }
                  />
                  <span className="sr-only">Incluir {item.description}</span>
                </label>
                <div>
                  <p className="font-medium">
                    {item.description}{" "}
                    {item.duplicate && (
                      <span className="text-muted-foreground text-sm">· Duplicado</span>
                    )}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {item.date.split("-").reverse().join("/")} ·{" "}
                    <span className="tabular">{formatMoney(money(item.amount))}</span>
                  </p>
                </div>
                <Select
                  name={`category-${item.id}`}
                  defaultValue={item.suggestedCategoryId ?? ""}
                  items={categories.map((c) => ({ value: c.id, label: c.name }))}
                >
                  <SelectTrigger aria-label={`Categoria de ${item.description}`} className="w-full">
                    <SelectValue placeholder="Categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </li>
            );
          })}
        </ul>
        {batch.batch.format === "csv" && (
          <label className="flex items-center gap-2 text-sm">
            <Input type="checkbox" name="confirmClosed" value="true" className="size-4" />
            Confirmo alterações em faturas fechadas
          </label>
        )}
        <FieldError>{confirmState.error}</FieldError>
        <Button disabled={confirming || selected.length === 0} type="submit">
          Importar {selected.length} {selected.length === 1 ? "lançamento" : "lançamentos"}
        </Button>
      </form>
      <form action={discard}>
        <input type="hidden" name="batchId" value={batch.batch.id} />
        <FieldError>{discardState.error}</FieldError>
        <Button variant="outline" disabled={discarding} type="submit">
          Descartar lote
        </Button>
      </form>
    </div>
  );
}
