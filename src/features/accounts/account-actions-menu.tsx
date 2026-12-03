"use client";

import Link from "next/link";
import { Archive, EllipsisVertical, Pencil, Scale } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AccountFormDialog, type AccountFormValues } from "./account-form-dialog";
import { archiveAccountAction } from "./actions";
import { AdjustBalanceDialog } from "./adjust-balance-dialog";
import type { Money } from "@/domain/money/money";

export function AccountActionsMenu({
  account,
  currentBalance,
}: {
  account: AccountFormValues;
  currentBalance: Money;
}) {
  const [editing, setEditing] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              className="shrink-0"
              aria-label={`Ações para ${account.name}`}
            >
              <EllipsisVertical />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          {account.type === "credit_card" && (
            <DropdownMenuItem render={<Link href={`/faturas?conta=${account.id}`} />}>
              Ver faturas
            </DropdownMenuItem>
          )}
          {account.type === "investment" && (
            <DropdownMenuItem onClick={() => setAdjusting(true)}>
              <Scale /> Ajustar saldo
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <Pencil /> Editar
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await archiveAccountAction(account.id);
                if (res.ok) toast.success("Conta arquivada.");
                else toast.error(res.message ?? "Não foi possível arquivar.");
              })
            }
          >
            <Archive /> Arquivar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AccountFormDialog account={account} open={editing} onOpenChange={setEditing} />
      {account.type === "investment" && (
        <AdjustBalanceDialog
          accountId={account.id}
          currentBalance={currentBalance}
          open={adjusting}
          onOpenChange={setAdjusting}
        />
      )}
    </>
  );
}
