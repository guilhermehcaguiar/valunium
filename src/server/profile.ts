import "server-only";
import { clerkClient } from "@clerk/nextjs/server";

/** Atualiza o nome do próprio usuário no Clerk. O userId vem sempre de requireUserId(). */
export async function updateUserName(
  userId: string,
  name: { firstName: string; lastName: string | null },
) {
  const client = await clerkClient();
  await client.users.updateUser(userId, {
    firstName: name.firstName,
    lastName: name.lastName ?? "",
  });
}
