"use client";

import { useActionState, useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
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
  addGoalMovementAction,
  createGoalAction,
  deleteGoalAction,
  type GoalFormState,
} from "./actions";

export function NewGoalDialog({ today }: { today: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<GoalFormState, FormData>(
    async (prev, formData) => {
      const result = await createGoalAction(prev, formData);
      if (result.ok) {
        setOpen(false);
        toast.success("Meta criada.");
      }
      return result;
    },
    { ok: false },
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Nova meta
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Nova meta</DialogTitle>
            <DialogDescription>Quanto você quer juntar e até quando.</DialogDescription>
          </DialogHeader>
          <form action={action} className="flex flex-col gap-5">
            <Field>
              <FieldLabel htmlFor="goal-name">Nome</FieldLabel>
              <Input
                id="goal-name"
                name="name"
                maxLength={80}
                placeholder="Reserva de emergência"
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="goal-target">Valor-alvo (R$)</FieldLabel>
              <Input
                id="goal-target"
                name="target"
                inputMode="decimal"
                placeholder="10.000,00"
                required
              />
            </Field>
            <Field data-invalid={!!state.error}>
              <FieldLabel htmlFor="goal-deadline">Prazo</FieldLabel>
              <Input id="goal-deadline" name="deadline" type="date" min={today} required />
              <FieldError>{state.error}</FieldError>
            </Field>
            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {pending ? "Criando…" : "Criar meta"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function GoalMovementDialog({
  goalId,
  goalName,
  kind,
}: {
  goalId: string;
  goalName: string;
  kind: "contribution" | "withdrawal";
}) {
  const [open, setOpen] = useState(false);
  const label = kind === "contribution" ? "Guardar" : "Retirar";
  const [state, action, pending] = useActionState<GoalFormState, FormData>(
    async (prev, formData) => {
      const result = await addGoalMovementAction(prev, formData);
      if (result.ok) {
        setOpen(false);
        toast.success(kind === "contribution" ? "Aporte registrado." : "Retirada registrada.");
      }
      return result;
    },
    { ok: false },
  );
  return (
    <>
      <Button
        variant={kind === "contribution" ? "outline" : "ghost"}
        size="sm"
        onClick={() => setOpen(true)}
      >
        {kind === "contribution" ? <Plus /> : <Minus />} {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {label} em {goalName}
            </DialogTitle>
          </DialogHeader>
          <form action={action} className="flex flex-col gap-5">
            <input type="hidden" name="goalId" value={goalId} />
            <input type="hidden" name="kind" value={kind} />
            <Field data-invalid={!!state.error}>
              <FieldLabel htmlFor={`goal-amount-${goalId}-${kind}`}>Valor (R$)</FieldLabel>
              <Input
                id={`goal-amount-${goalId}-${kind}`}
                name="amount"
                inputMode="decimal"
                required
              />
              <FieldError>{state.error}</FieldError>
            </Field>
            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {pending ? "Salvando…" : label}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function DeleteGoalButton({ goalId, goalName }: { goalId: string; goalName: string }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Excluir meta ${goalName}`}
        onClick={() => setOpen(true)}
      >
        <Trash2 />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Excluir “{goalName}”?</DialogTitle>
            <DialogDescription>
              A meta e o histórico de aportes serão apagados. Seus saldos de conta não mudam.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => {
                setPending(true);
                void deleteGoalAction(goalId, true).then((result) => {
                  setPending(false);
                  if (result.ok) {
                    setOpen(false);
                    toast.success("Meta excluída.");
                  } else toast.error(result.error ?? "Não foi possível excluir.");
                });
              }}
            >
              {pending ? "Excluindo…" : "Excluir meta"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
