"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatMoney, toInputText, type Money } from "@/domain/money/money";
import { adjustInvestmentBalanceAction } from "./actions";

export function AdjustBalanceDialog({
  accountId,
  currentBalance,
  open,
  onOpenChange,
}: {
  accountId: string;
  currentBalance: Money;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [value, setValue] = useState(toInputText(currentBalance.amount));
  const [pending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ajustar saldo</DialogTitle>
          <DialogDescription>
            Saldo atual: <span className="tabular">{formatMoney(currentBalance)}</span>. Informe o
            saldo atual da conta.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            startTransition(async () => {
              const result = await adjustInvestmentBalanceAction(accountId, value);
              if (result.ok) {
                toast.success(result.message);
                onOpenChange(false);
              } else toast.error(result.message ?? "Não foi possível ajustar o saldo.");
            });
          }}
          className="flex flex-col gap-6"
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`reported-balance-${accountId}`}>Novo saldo (R$)</FieldLabel>
              <Input
                id={`reported-balance-${accountId}`}
                inputMode="decimal"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder="1.250,00"
                className="tabular"
                required
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Salvando…" : "Ajustar saldo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
