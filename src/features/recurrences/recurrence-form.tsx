"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import type { CategoryTreeItem } from "@/domain/categories/tree";
import { createRecurrenceAction, endRecurrenceAction } from "./actions";

export function RecurrenceForm({
  accounts,
  categories,
  today,
}: {
  accounts: { id: string; name: string }[];
  categories: CategoryTreeItem[];
  today: string;
}) {
  const [kind, setKind] = useState("expense");
  const [state, action, pending] = useActionState(createRecurrenceAction, { ok: false });
  const matching = categories.filter((category) => category.kind === kind);
  return (
    <form action={action} className="bg-card grid gap-4 rounded-2xl border p-5">
      <h2 className="text-lg font-medium">Nova recorrência</h2>
      <Field>
        <FieldLabel htmlFor="recurrence-kind">Tipo</FieldLabel>
        <Select
          name="kind"
          value={kind}
          onValueChange={(value) => {
            if (value) setKind(value);
          }}
          items={[
            { value: "expense", label: "Despesa" },
            { value: "income", label: "Receita" },
          ]}
        >
          <SelectTrigger id="recurrence-kind" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="expense">Despesa</SelectItem>
            <SelectItem value="income">Receita</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <label className="grid gap-1 text-sm">
        Descrição
        <Input name="description" required maxLength={120} />
      </label>
      <label className="grid gap-1 text-sm">
        Valor (R$)
        <Input name="amount" required inputMode="decimal" placeholder="0,00" />
      </label>
      <Field>
        <FieldLabel htmlFor="recurrence-account">Conta</FieldLabel>
        <Select
          name="accountId"
          required
          items={accounts.map((a) => ({ value: a.id, label: a.name }))}
        >
          <SelectTrigger id="recurrence-account" className="w-full">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="recurrence-category">Categoria</FieldLabel>
        <Select
          key={kind}
          name="categoryId"
          required
          items={matching.flatMap((c) => [
            { value: c.id, label: c.name },
            ...c.children.map((child) => ({ value: child.id, label: `${c.name} › ${child.name}` })),
          ])}
        >
          <SelectTrigger id="recurrence-category" className="w-full">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {matching.flatMap((c) => [
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>,
              ...c.children.map((child) => (
                <SelectItem key={child.id} value={child.id}>
                  {c.name} › {child.name}
                </SelectItem>
              )),
            ])}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="recurrence-frequency">Frequência</FieldLabel>
        <Select
          name="frequency"
          defaultValue="monthly"
          items={[
            { value: "weekly", label: "Semanal" },
            { value: "monthly", label: "Mensal" },
            { value: "yearly", label: "Anual" },
          ]}
        >
          <SelectTrigger id="recurrence-frequency" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="weekly">Semanal</SelectItem>
            <SelectItem value="monthly">Mensal</SelectItem>
            <SelectItem value="yearly">Anual</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <label className="grid gap-1 text-sm">
        A cada
        <Input name="interval" type="number" min="1" max="120" defaultValue="1" required />
      </label>
      <label className="grid gap-1 text-sm">
        Início
        <Input name="startDate" type="date" defaultValue={today} required />
      </label>
      <label className="grid gap-1 text-sm">
        Fim (opcional)
        <Input name="endDate" type="date" />
      </label>
      {state.message && (
        <p role="status" className="text-sm">
          {state.message}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        Criar recorrência
      </Button>
    </form>
  );
}
export function EndRecurrence({ id }: { id: string }) {
  const [state, action, pending] = useActionState(endRecurrenceAction, { ok: false });
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outline" disabled={pending}>
        Encerrar
      </Button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
