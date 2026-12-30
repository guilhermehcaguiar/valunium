"use server";
import { clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUserId } from "@/server/auth";
import { deleteAllUserData } from "@/server/account-deletion";

export type AccountFormState = { ok: boolean; error?: string };
export async function deleteAccountAction(
  _previous: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const userId = await requireUserId();
  if (!z.literal("EXCLUIR").safeParse(form.get("confirmation")).success)
    return { ok: false, error: "Digite EXCLUIR para confirmar." };
  try {
    await deleteAllUserData(userId);
  } catch {
    console.error("Falha ao excluir dados da conta no banco.");
    return { ok: false, error: "Não foi possível excluir seus dados. Tente novamente." };
  }
  try {
    const client = await clerkClient();
    await client.users.deleteUser(userId);
  } catch {
    console.error("Falha ao excluir usuário no Clerk após exclusão dos dados.");
    revalidatePath("/conta");
    return {
      ok: false,
      error: "Seus dados foram excluídos, mas não foi possível excluir sua conta. Tente novamente.",
    };
  }
  revalidatePath("/", "layout");
  redirect("/");
}
