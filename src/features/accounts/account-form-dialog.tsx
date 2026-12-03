"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ACCOUNT_TYPE_LABEL,
  ACCOUNT_TYPES,
  type AccountType,
} from "@/domain/accounts/account-types";
import { saveAccountAction, type FormState } from "./actions";

const typeItems = ACCOUNT_TYPES.map((value) => ({ value, label: ACCOUNT_TYPE_LABEL[value] }));

export interface AccountFormValues {
  id: string;
  name: string;
  type: AccountType;
  /** Saldo inicial já formatado para edição, ex.: "1.234,56". */
  initialBalance: string;
  creditLimit?: string;
  closingDay?: number | null;
  dueDay?: number | null;
}

export function AccountFormDialog({
  trigger,
  account,
  open: controlledOpen,
  onOpenChange,
}: {
  trigger?: React.ReactElement;
  account?: AccountFormValues;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [type, setType] = useState<AccountType>(account?.type ?? "checking");
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      const result = await saveAccountAction(prev, formData);
      if (result.ok) {
        setOpen(false);
        toast.success(account ? "Conta atualizada." : "Conta criada.");
      } else if (result.message) {
        toast.error(result.message);
      }
      return result;
    },
    { ok: false },
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{account ? "Editar conta" : "Nova conta"}</DialogTitle>
          <DialogDescription>
            O saldo atual é sempre calculado a partir do saldo inicial e dos lançamentos.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-6">
          {account && <input type="hidden" name="id" value={account.id} />}
          <FieldGroup>
            <Field data-invalid={!!state.errors?.name}>
              <FieldLabel htmlFor="account-name">Nome</FieldLabel>
              <Input
                id="account-name"
                name="name"
                placeholder="Ex.: Itaú, Nubank, Carteira"
                defaultValue={account?.name}
                aria-invalid={!!state.errors?.name}
                autoComplete="off"
                required
              />
              <FieldError>{state.errors?.name}</FieldError>
            </Field>
            <Field data-invalid={!!state.errors?.type}>
              <FieldLabel htmlFor="account-type">Tipo</FieldLabel>
              <Select
                name="type"
                items={typeItems}
                value={type}
                onValueChange={(value) => {
                  if (value) setType(value as AccountType);
                }}
              >
                <SelectTrigger id="account-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {typeItems.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError>{state.errors?.type}</FieldError>
            </Field>
            {type === "credit_card" && (
              <>
                <Field>
                  <FieldLabel htmlFor="card-limit">Limite (R$)</FieldLabel>
                  <Input
                    id="card-limit"
                    name="creditLimit"
                    inputMode="decimal"
                    defaultValue={account?.creditLimit}
                    required
                  />
                  <FieldError>{state.errors?.creditLimit}</FieldError>
                </Field>
                <Field>
                  <FieldLabel htmlFor="closing-day">Dia de fechamento</FieldLabel>
                  <Input
                    id="closing-day"
                    name="closingDay"
                    type="number"
                    min="1"
                    max="31"
                    defaultValue={account?.closingDay ?? ""}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="due-day">Dia de vencimento</FieldLabel>
                  <Input
                    id="due-day"
                    name="dueDay"
                    type="number"
                    min="1"
                    max="31"
                    defaultValue={account?.dueDay ?? ""}
                    required
                  />
                </Field>
              </>
            )}
            <Field data-invalid={!!state.errors?.initialBalance}>
              <FieldLabel htmlFor="account-initial">Saldo inicial (R$)</FieldLabel>
              <Input
                id="account-initial"
                name="initialBalance"
                inputMode="decimal"
                placeholder="0,00"
                defaultValue={account?.initialBalance}
                aria-invalid={!!state.errors?.initialBalance}
                className="tabular"
              />
              <FieldError>{state.errors?.initialBalance}</FieldError>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" size="lg" disabled={pending} className="h-10 px-5">
              {pending ? "Salvando…" : account ? "Salvar alterações" : "Criar conta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
