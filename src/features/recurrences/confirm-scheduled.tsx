"use client";
import { useActionState, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toInputText } from "@/domain/money/money";
import { civilToday } from "@/domain/dates/dates";
import { TransactionDialog } from "@/features/transactions/transaction-dialog";
import { confirmScheduledAction } from "./actions";

export function ConfirmScheduled({
  id,
  amount,
  date,
}: {
  id: string;
  amount: number;
  date: string;
}) {
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState("");
  const [state, action, pending] = useActionState(
    async (_: { ok: boolean; message?: string }, form: FormData) => {
      const result = await confirmScheduledAction(_, form);
      if (result.ok) {
        setOpen(false);
        toast.success(result.message);
      }
      return result;
    },
    { ok: false },
  );
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setToday(civilToday(new Date()));
          setOpen(true);
        }}
      >
        Confirmar
      </Button>
      {open && (
        <TransactionDialog title="Confirmar previsto" onClose={() => setOpen(false)}>
          <form action={action} className="grid gap-4">
            <input type="hidden" name="id" value={id} />
            <Field>
              <FieldLabel htmlFor={`amount-${id}`}>Valor (R$)</FieldLabel>
              <Input
                id={`amount-${id}`}
                name="amount"
                defaultValue={toInputText(amount)}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`date-${id}`}>Data</FieldLabel>
              <Input
                id={`date-${id}`}
                name="date"
                type="date"
                defaultValue={date > today ? today : date}
                max={today}
                required
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="confirmClosedStatement" /> Confirmo alterar uma fatura
              fechada
            </label>
            {state.message && !state.ok && <p role="alert">{state.message}</p>}
            <Button type="submit" disabled={pending}>
              Confirmar
            </Button>
          </form>
        </TransactionDialog>
      )}
    </>
  );
}
