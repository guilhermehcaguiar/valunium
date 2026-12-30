"use server";

import { revalidatePath } from "next/cache";
import { parsePersonName } from "@/domain/profile/name";
import { requireUserId } from "@/server/auth";
import { updateUserName } from "@/server/profile";

export type NameFormState = { ok: boolean; error?: string };

export async function saveNameAction(
  _prev: NameFormState,
  formData: FormData,
): Promise<NameFormState> {
  const userId = await requireUserId();
  const first = formData.get("firstName");
  const last = formData.get("lastName");
  const parsed = parsePersonName(
    typeof first === "string" ? first : "",
    typeof last === "string" ? last : "",
  );
  if (!parsed.ok) return { ok: false, error: parsed.error };
  try {
    await updateUserName(userId, parsed);
  } catch {
    return { ok: false, error: "Não foi possível salvar agora. Tente de novo." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
