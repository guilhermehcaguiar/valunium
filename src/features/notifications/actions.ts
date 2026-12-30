"use server";
import { z } from "zod";
import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { requireUserId } from "@/server/auth";
import { markRead, setNotificationPreference } from "@/server/notifications";
export async function markReadAction(form: FormData) {
  const userId = await requireUserId();
  const id = z
    .uuid()
    .optional()
    .parse(form.get("id") || undefined);
  await connection();
  await markRead(userId, id);
  revalidatePath("/", "layout");
}
export async function setPreferenceAction(form: FormData) {
  const userId = await requireUserId();
  const type = z
    .enum([
      "budget.threshold_reached",
      "scheduled.overdue",
      "statement.closing_soon",
      "statement.due_soon",
    ])
    .parse(form.get("type"));
  const enabled = z.enum(["true", "false"]).parse(form.get("enabled")) === "true";
  await connection();
  await setNotificationPreference(userId, type, enabled);
  revalidatePath("/", "layout");
}
