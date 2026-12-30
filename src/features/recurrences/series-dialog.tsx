"use client";
import { useActionState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toInputText } from "@/domain/money/money";
import { TransactionDialog } from "@/features/transactions/transaction-dialog";
import type { CategoryTreeItem } from "@/domain/categories/tree";
import type { TransactionRow } from "@/server/transactions";
import { changeRecurrenceSeriesAction } from "./actions";

export function SeriesDialog({
  transaction,
  mode,
  onClose,
  categories,
}: {
  transaction: TransactionRow;
  mode: "edit" | "delete";
  onClose: () => void;
  categories: CategoryTreeItem[];
}) {
  const [state, action, pending] = useActionState(
    async (previous: { ok: boolean; message?: string }, form: FormData) => {
      const result = await changeRecurrenceSeriesAction(previous, form);
      if (result.ok) {
        onClose();
        toast.success(result.message);
      }
      return result;
    },
    { ok: false },
  );
  return (
    <TransactionDialog
      title={
        transaction.isInstallment
          ? mode === "edit"
            ? "Editar parcelas"
            : "Excluir parcelas"
          : mode === "edit"
            ? "Editar recorrência"
            : "Excluir recorrência"
      }
      onClose={onClose}
    >
      <form action={action} className="grid gap-4">
        <input type="hidden" name="id" value={transaction.id} />
        <input type="hidden" name="operation" value={mode} />
        {mode === "edit" && (
          <>
            <label className="grid gap-1 text-sm">
              Descrição
              <Input
                name="description"
                defaultValue={transaction.description}
                maxLength={120}
                required
              />
            </label>
            {transaction.isInstallment ? (
              <>
                <input type="hidden" name="amount" value={toInputText(transaction.amount.amount)} />
                <label className="grid gap-1 text-sm">
                  Categoria
                  <select
                    name="categoryId"
                    defaultValue=""
                    className="bg-background rounded-md border p-2"
                  >
                    <option value="">Manter categorias atuais</option>
                    {categories
                      .filter((category) => category.kind === "expense")
                      .flatMap((category) => [category, ...category.children])
                      .map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Novo valor total da compra (R$, opcional)
                  <Input name="total" inputMode="decimal" placeholder="Manter valor atual" />
                </label>
                <p className="text-muted-foreground text-sm">
                  O novo total redistribui todas as parcelas não pagas; o escopo aplica-se à
                  descrição e à categoria.
                </p>
              </>
            ) : (
              <label className="grid gap-1 text-sm">
                Valor (R$)
                <Input
                  name="amount"
                  defaultValue={toInputText(transaction.amount.amount)}
                  required
                />
              </label>
            )}
          </>
        )}
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Aplicar a</legend>
          <label>
            <input type="radio" name="scope" value="this" defaultChecked /> Este lançamento
          </label>
          <label>
            <input type="radio" name="scope" value="this_and_following" /> Este e os próximos
          </label>
          <label>
            <input type="radio" name="scope" value="all" /> Todos
          </label>
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="includePosted" /> Incluir lançamentos já confirmados
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="confirmClosedStatement" /> Confirmo alterar uma fatura
          fechada
        </label>
        {state.message && !state.ok && <p role="alert">{state.message}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant={mode === "delete" ? "destructive" : "default"}
            disabled={pending}
          >
            {mode === "delete" ? "Excluir" : "Salvar"}
          </Button>
        </div>
      </form>
    </TransactionDialog>
  );
}
