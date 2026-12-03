"use client";

import { useActionState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { CategoryKind } from "@/domain/categories/tree";
import { saveCategoryAction, type CategoryFormState } from "./actions";

export type CategoryDialogMode =
  | { type: "create"; kind: CategoryKind; parentId?: string; parentName?: string }
  | { type: "rename"; kind: CategoryKind; id: string; name: string };

export function CategoryDialog({
  mode,
  onClose,
}: {
  mode: CategoryDialogMode | null;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState<CategoryFormState, FormData>(
    async (prev, formData) => {
      const result = await saveCategoryAction(prev, formData);
      if (result.ok) {
        onClose();
        toast.success(mode?.type === "rename" ? "Categoria renomeada." : "Categoria criada.");
      }
      return result;
    },
    { ok: false },
  );

  const title = !mode
    ? ""
    : mode.type === "rename"
      ? "Renomear"
      : mode.parentName
        ? `Nova subcategoria em ${mode.parentName}`
        : "Nova categoria";

  return (
    <Dialog open={!!mode} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {mode && (
          <form action={action} className="flex flex-col gap-6">
            <input type="hidden" name="kind" value={mode.kind} />
            {mode.type === "rename" && <input type="hidden" name="id" value={mode.id} />}
            {mode.type === "create" && mode.parentId && (
              <input type="hidden" name="parentId" value={mode.parentId} />
            )}
            <Field data-invalid={!!state.error}>
              <FieldLabel htmlFor="category-name">Nome</FieldLabel>
              <Input
                id="category-name"
                name="name"
                defaultValue={mode.type === "rename" ? mode.name : undefined}
                aria-invalid={!!state.error}
                autoComplete="off"
                autoFocus
                required
              />
              <FieldError>{state.error}</FieldError>
            </Field>
            <DialogFooter>
              <Button type="submit" size="lg" disabled={pending} className="h-10 px-5">
                {pending ? "Salvando…" : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
