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
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { deleteAccountAction, type AccountFormState } from "./actions";

export function DeleteAccountDialog() {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [state, action, pending] = useActionState<AccountFormState, FormData>(
    async (prev, form) => {
      const result = await deleteAccountAction(prev, form);
      if (result.error) toast.error(result.error);
      return result;
    },
    { ok: false },
  );
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Excluir conta
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) setConfirmation("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir conta</DialogTitle>
            <DialogDescription>
              Todos os seus dados e sua conta serão excluídos permanentemente. Esta ação não pode
              ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <form action={action} className="flex flex-col gap-5">
            <Field data-invalid={!!state.error}>
              <FieldLabel htmlFor="confirmation">Digite EXCLUIR para confirmar</FieldLabel>
              <Input
                id="confirmation"
                name="confirmation"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off"
              />
              <FieldError>{state.error}</FieldError>
            </Field>
            <DialogFooter>
              <Button
                type="submit"
                variant="destructive"
                disabled={pending || confirmation !== "EXCLUIR"}
              >
                {pending ? "Excluindo…" : "Excluir minha conta"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
