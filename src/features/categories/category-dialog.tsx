"use client";

import { useActionState, useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CategoryKind } from "@/domain/categories/tree";
import { mergeCategoryAction, saveCategoryAction, type CategoryFormState } from "./actions";

export type CategoryDialogMode =
  | { type: "create"; kind: CategoryKind; parentId?: string; parentName?: string }
  | { type: "rename"; kind: CategoryKind; id: string; name: string }
  | { type: "merge"; kind: CategoryKind; id: string; name: string };

export function CategoryDialog({
  mode,
  mergeTargets,
  onClose,
}: {
  mode: CategoryDialogMode | null;
  mergeTargets: { id: string; name: string; kind: CategoryKind; parentId: string | null }[];
  onClose: () => void;
}) {
  const [targetId, setTargetId] = useState("");
  const [merging, setMerging] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const mergeOptions =
    mode?.type === "merge"
      ? mergeTargets.filter((target) => target.kind === mode.kind && target.id !== mode.id)
      : [];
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
      : mode.type === "merge"
        ? `Mesclar “${mode.name}”`
        : mode.parentName
          ? `Nova subcategoria em ${mode.parentName}`
          : "Nova categoria";

  return (
    <Dialog open={!!mode} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {mode?.type === "merge" ? (
          confirming ? (
            <div className="flex flex-col gap-5">
              <p className="text-sm">
                Mesclar “{mode.name}” em “
                {mergeTargets.find((target) => target.id === targetId)?.name}”? Os lançamentos e
                subcategorias serão movidos e “{mode.name}” será arquivada. Não dá para desfazer.
              </p>
              {error && <p className="text-destructive text-sm">{error}</p>}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={merging}
                  onClick={() => setConfirming(false)}
                >
                  Voltar
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={merging}
                  onClick={() => {
                    setMerging(true);
                    void mergeCategoryAction(mode.id, targetId).then((result) => {
                      setMerging(false);
                      if (result.ok) {
                        onClose();
                        toast.success("Categorias mescladas.");
                      } else setError(result.error ?? "Não foi possível mesclar as categorias.");
                    });
                  }}
                >
                  {merging ? "Mesclando…" : "Confirmar mesclagem"}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <Field data-invalid={!!error}>
                <FieldLabel htmlFor="merge-target">Categoria de destino</FieldLabel>
                <Select
                  value={targetId}
                  onValueChange={(value) => {
                    setTargetId(String(value ?? ""));
                    setError(undefined);
                  }}
                  items={mergeOptions.map((target) => ({ value: target.id, label: target.name }))}
                >
                  <SelectTrigger id="merge-target" className="w-full">
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {mergeOptions.map((target) => (
                      <SelectItem key={target.id} value={target.id}>
                        {target.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError>{error}</FieldError>
              </Field>
              <p className="text-muted-foreground text-sm">
                Os lançamentos e subcategorias serão movidos para o destino. A categoria de origem
                será arquivada.
              </p>
              <DialogFooter>
                <Button
                  type="button"
                  size="lg"
                  disabled={!targetId}
                  onClick={() => setConfirming(true)}
                >
                  Mesclar
                </Button>
              </DialogFooter>
            </div>
          )
        ) : (
          mode && (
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
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
