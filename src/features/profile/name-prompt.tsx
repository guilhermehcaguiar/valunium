"use client";

import { useActionState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { saveNameAction, type NameFormState } from "./actions";

/** Aparece no painel só para contas sem nome (criadas antes de o cadastro exigir nome). */
export function NamePrompt() {
  const [state, action, pending] = useActionState<NameFormState, FormData>(
    async (prev, formData) => {
      const result = await saveNameAction(prev, formData);
      if (result.ok) toast.success("Nome salvo.");
      return result;
    },
    { ok: false },
  );

  if (state.ok) return null;

  return (
    <section
      aria-label="Como podemos te chamar?"
      className="bg-card shadow-card rounded-2xl border p-5 sm:p-6"
    >
      <h2 className="font-medium">Como podemos te chamar?</h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Seu nome aparece na saudação e no menu da conta.
      </p>
      <form action={action} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Field data-invalid={!!state.error}>
          <FieldLabel htmlFor="profile-first-name">Nome</FieldLabel>
          <Input
            id="profile-first-name"
            name="firstName"
            autoComplete="given-name"
            maxLength={60}
            required
          />
          <FieldError>{state.error}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor="profile-last-name">Sobrenome (opcional)</FieldLabel>
          <Input
            id="profile-last-name"
            name="lastName"
            autoComplete="family-name"
            maxLength={60}
          />
        </Field>
        <Button type="submit" disabled={pending} className="self-end">
          {pending ? "Salvando…" : "Salvar"}
        </Button>
      </form>
    </section>
  );
}
