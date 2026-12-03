"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUserId } from "@/server/auth";
import {
  archiveCategory,
  categoryName,
  createCategory,
  renameCategory,
} from "@/server/categories";

export type CategoryFormState = { ok: boolean; error?: string };

const formSchema = z.object({
  id: z.uuid().optional(),
  name: categoryName,
  kind: z.enum(["income", "expense"]),
  parentId: z.uuid().optional(),
});

export async function saveCategoryAction(
  _prev: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const userId = await requireUserId();
  const parsed = formSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    kind: formData.get("kind"),
    parentId: formData.get("parentId") || undefined,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const { id, name, kind, parentId } = parsed.data;
  const result = id
    ? await renameCategory(userId, id, name)
    : await createCategory(userId, { name, kind, parentId: parentId ?? null });
  if (!result.ok) return { ok: false, error: result.message };

  revalidatePath("/categorias");
  return { ok: true };
}

export async function archiveCategoryAction(id: string): Promise<CategoryFormState> {
  const userId = await requireUserId();
  const result = await archiveCategory(userId, id);
  revalidatePath("/categorias");
  return result.ok ? { ok: true } : { ok: false, error: result.message };
}
