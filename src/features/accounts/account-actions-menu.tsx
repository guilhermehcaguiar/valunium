"use client";

import { Archive, EllipsisVertical, Pencil } from "lucide-react";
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

export function AccountActionsMenu({ account }: { account: AccountFormValues }) {
  const [editing, setEditing] = useState(false);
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
    </>
  );
}
