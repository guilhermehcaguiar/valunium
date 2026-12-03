"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { TransactionDialog } from "./transaction-dialog";
import { TransactionForm, type TransactionOptions } from "./transaction-form";

export function NewTransaction({
  modal,
  today,
  ...options
}: TransactionOptions & { modal: boolean; today: string }) {
  const router = useRouter();
  const close = () => (modal ? router.back() : router.replace("/lancamentos"));
  const form = options.accounts.length ? (
    <TransactionForm
      {...options}
      today={today}
      onCancel={close}
      onSaved={(month) => {
        toast.success("Lançamento criado.");
        router.replace(`/lancamentos?mes=${month}`);
      }}
    />
  ) : (
    <p className="text-muted-foreground text-sm">
      <Link href="/contas" className="text-primary underline">
        Crie uma conta
      </Link>{" "}
      para registrar um lançamento.
    </p>
  );

  if (modal)
    return (
      <TransactionDialog title="Novo lançamento" onClose={close}>
        {form}
      </TransactionDialog>
    );
  return (
    <section className="bg-card shadow-card mx-auto max-w-lg rounded-2xl border p-5 sm:p-6">
      <h1 className="mb-5 text-2xl font-medium tracking-tight">Novo lançamento</h1>
      {form}
    </section>
  );
}
