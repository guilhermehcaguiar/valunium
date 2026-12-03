"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TransactionDialog } from "@/features/transactions/transaction-dialog";
import { TransactionForm, type AccountOption } from "@/features/transactions/transaction-form";

export function PayStatement({
  id,
  destination,
  accounts,
  amount,
  today,
}: {
  id: string;
  destination: AccountOption;
  accounts: AccountOption[];
  amount: string;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <Button onClick={() => setOpen(true)}>Pagar fatura</Button>
      {open && (
        <TransactionDialog title="Pagar fatura" onClose={() => setOpen(false)}>
          <TransactionForm
            accounts={accounts}
            allAccounts={[...accounts, destination]}
            categories={[]}
            today={today}
            statementPayment={{ id, destinationId: destination.id, amount }}
            onCancel={() => setOpen(false)}
            onSaved={() => {
              setOpen(false);
              toast.success("Pagamento registrado.");
              router.refresh();
            }}
          />
        </TransactionDialog>
      )}
    </>
  );
}
