"use client";

import { useActionState, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { removeBudgetAction, saveBudgetAction, type BudgetFormState } from "./actions";

export type BudgetCategoryOption = { id: string; label: string };

type Editing = { categoryId: string; label: string; amountText: string } | null;

/** Criar orçamento (com escolha de categoria) ou editar o limite de um existente. */
export function BudgetDialog({
  options,
  editing,
  trigger,
}: {
  options: BudgetCategoryOption[];
  editing?: Editing;
  trigger: "new" | "edit";
}) {
  const [open, setOpen] = useState(false);
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? "");
  const [state, action, pending] = useActionState<BudgetFormState, FormData>(
    async (prev, formData) => {
      const result = await saveBudgetAction(prev, formData);
      if (result.ok) {
        setOpen(false);
        toast.success("Orçamento salvo.");
      }
      return result;
    },
    { ok: false },
  );

  return (
    <>
      {trigger === "new" ? (
        <Button onClick={() => setOpen(true)} disabled={options.length === 0}>
          <Plus /> Definir orçamento
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Editar orçamento de ${editing?.label}`}
          onClick={() => setOpen(true)}
        >
          <Pencil />
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? editing.label : "Definir orçamento"}</DialogTitle>
            <DialogDescription>
              Limite mensal. A alteração vale a partir do mês atual.
            </DialogDescription>
          </DialogHeader>
          <form action={action} className="flex flex-col gap-5">
            {editing ? (
              <input type="hidden" name="categoryId" value={editing.categoryId} />
            ) : (
              <Field>
                <FieldLabel htmlFor="budget-category">Categoria</FieldLabel>
                <Select
                  name="categoryId"
                  value={categoryId}
                  onValueChange={(value) => setCategoryId(String(value ?? ""))}
                  items={options.map((option) => ({ value: option.id, label: option.label }))}
                >
                  <SelectTrigger id="budget-category" className="w-full">
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
            <Field data-invalid={!!state.error}>
              <FieldLabel htmlFor="budget-amount">Limite mensal (R$)</FieldLabel>
              <Input
                id="budget-amount"
                name="amount"
                inputMode="decimal"
                placeholder="500,00"
                defaultValue={editing?.amountText}
                required
              />
              <FieldError>{state.error}</FieldError>
            </Field>
            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {pending ? "Salvando…" : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RemoveBudgetButton({ categoryId, label }: { categoryId: string; label: string }) {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Remover orçamento de ${label}`}
      disabled={pending}
      onClick={() => {
        setPending(true);
        void removeBudgetAction(categoryId).then((result) => {
          setPending(false);
          if (result.ok) toast.success("Orçamento removido.");
          else toast.error(result.error ?? "Não foi possível remover.");
        });
      }}
    >
      <Trash2 />
    </Button>
  );
}
