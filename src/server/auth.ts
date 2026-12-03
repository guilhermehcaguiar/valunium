import "server-only";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

/**
 * Único ponto de onde o userId sai. Toda leitura/escrita de dados recebe o
 * userId daqui — nunca do cliente (CLAUDE.md, ADR-0003).
 */
export async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) redirect("/entrar");
  return userId;
}
