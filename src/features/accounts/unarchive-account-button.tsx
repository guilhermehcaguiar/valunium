"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { unarchiveAccountAction } from "./actions";

export function UnarchiveAccountButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const result = await unarchiveAccountAction(id);
          if (result.ok) toast.success("Conta reativada.");
          else toast.error(result.message ?? "Não foi possível reativar a conta.");
        });
      }}
    >
      {pending ? "Reativando…" : "Reativar"}
    </Button>
  );
}
