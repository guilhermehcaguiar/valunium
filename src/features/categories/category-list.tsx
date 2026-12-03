"use client";

import { Archive, EllipsisVertical, Merge, Pencil, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CategoryKind, CategoryNode, CategoryTreeItem } from "@/domain/categories/tree";
import { archiveCategoryAction, mergeTargetsAction } from "./actions";
import { CategoryDialog, type CategoryDialogMode } from "./category-dialog";
import { CategoryIcon } from "./category-icon";

export function CategoryList({ kind, tree }: { kind: CategoryKind; tree: CategoryTreeItem[] }) {
  const [mode, setMode] = useState<CategoryDialogMode | null>(null);
  const [mergeTargets, setMergeTargets] = useState<Awaited<ReturnType<typeof mergeTargetsAction>>>(
    [],
  );
  const [, startTransition] = useTransition();

  const archive = (c: CategoryNode) =>
    startTransition(async () => {
      const res = await archiveCategoryAction(c.id);
      if (res.ok) toast.success(`“${c.name}” arquivada.`);
      else toast.error(res.error ?? "Não foi possível arquivar.");
    });

  const menu = (c: CategoryNode, isParent: boolean) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={isParent ? "icon-lg" : "icon-xs"}
            aria-label={`Ações para ${c.name}`}
          >
            <EllipsisVertical />
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        {isParent && (
          <DropdownMenuItem
            onClick={() => {
              setMergeTargets([]);
              setMode({ type: "create", kind, parentId: c.id, parentName: c.name });
            }}
          >
            <Plus /> Nova subcategoria
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={() => {
            setMergeTargets([]);
            setMode({ type: "rename", kind, id: c.id, name: c.name });
          }}
        >
          <Pencil /> Renomear
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            setMode({ type: "merge", kind, id: c.id, name: c.name });
            setMergeTargets([]);
            void mergeTargetsAction().then((targets) =>
              setMergeTargets(
                targets.filter((target) => target.id !== c.id && target.kind === kind),
              ),
            );
          }}
        >
          <Merge /> Mesclar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => archive(c)}>
          <Archive /> Arquivar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button
          variant="outline"
          size="lg"
          className="h-10 px-4"
          onClick={() => {
            setMode({ type: "create", kind });
            setMergeTargets([]);
          }}
        >
          <Plus /> Nova categoria
        </Button>
      </div>
      <ul className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        {tree.map((c) => (
          <li key={c.id} className="border-border bg-card shadow-card rounded-2xl border p-4">
            <div className="flex items-center gap-3">
              <CategoryIcon icon={c.icon} color={c.color} />
              <p className="min-w-0 flex-1 truncate font-medium">{c.name}</p>
              {menu(c, true)}
            </div>
            {c.children.length > 0 && (
              <ul
                className="mt-3 flex flex-wrap gap-1.5 pl-[52px]"
                aria-label={`Subcategorias de ${c.name}`}
              >
                {c.children.map((s) => (
                  <li
                    key={s.id}
                    className="border-border bg-surface-2 text-muted-foreground inline-flex items-center gap-0.5 rounded-full border py-0.5 pr-0.5 pl-3 text-xs"
                  >
                    {s.name}
                    {menu(s, false)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      <CategoryDialog
        key={mode?.type === "merge" ? mode.id : (mode?.type ?? "closed")}
        mode={mode}
        mergeTargets={mergeTargets}
        onClose={() => setMode(null)}
      />
    </>
  );
}
