"use client";

import { Ellipsis } from "lucide-react";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TransactionRow } from "@/server/transactions";
import {
  deleteTransactionAction,
  deleteTransferAction,
  type TransactionFormState,
} from "./actions";
import { TransactionDialog } from "./transaction-dialog";
import { TransactionForm, type TransactionOptions } from "./transaction-form";

export function TransactionRowActions({
  transaction,
  options,
  month,
  today,
}: {
  transaction: TransactionRow;
  options: TransactionOptions;
  month: string;
  today: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const close = () => setMode(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Ações para ${transaction.description}`}
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setMode("edit")}>Editar</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setMode("delete")}>
            Excluir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {mode === "edit" && (
        <TransactionDialog
          title={transaction.transferGroupId ? "Editar transferência" : "Editar lançamento"}
          onClose={close}
        >
          <TransactionForm
            {...options}
            today={today}
            transaction={transaction}
            onCancel={close}
            onSaved={(savedMonth) => {
              close();
              toast.success(
                transaction.transferGroupId
                  ? "Transferência atualizada."
                  : "Lançamento atualizado.",
              );
              if (savedMonth !== month) router.replace(`/lancamentos?mes=${savedMonth}`);
            }}
          />
        </TransactionDialog>
      )}
      {mode === "delete" && <DeleteDialog transaction={transaction} onClose={close} />}
    </>
  );
}

function DeleteDialog({
  transaction,
  onClose,
}: {
  transaction: TransactionRow;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(
    async (): Promise<TransactionFormState> => {
      const result = transaction.transferGroupId
        ? await deleteTransferAction(transaction.id)
        : await deleteTransactionAction(transaction.id);
      if (result.ok) {
        onClose();
        toast.success(
          transaction.transferGroupId ? "Transferência excluída." : "Lançamento excluído.",
        );
      }
      return result;
    },
    { ok: false },
  );

  return (
    <TransactionDialog
      title={transaction.transferGroupId ? "Excluir transferência" : "Excluir lançamento"}
      onClose={onClose}
    >
      <p className="text-muted-foreground wrap-break-word">
        Excluir “{transaction.description}”?{" "}
        {transaction.transferGroupId
          ? "Os dois lados serão removidos dos saldos das contas."
          : "O valor será retirado do cálculo do saldo da conta."}
      </p>
      <form action={action} className="grid gap-4">
        {state.message && (
          <p role="alert" className="text-destructive">
            {state.message}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="destructive" disabled={pending}>
            {pending
              ? "Excluindo…"
              : transaction.transferGroupId
                ? "Excluir transferência"
                : "Excluir lançamento"}
          </Button>
        </div>
      </form>
    </TransactionDialog>
  );
}
