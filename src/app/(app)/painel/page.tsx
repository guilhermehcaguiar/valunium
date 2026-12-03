import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { NewTransactionButton, PageHeader } from "@/components/app-shell/app-shell";

export const metadata: Metadata = { title: "Visão geral" };

export default async function DashboardPage() {
  const user = await currentUser();
  return (
    <PageHeader
      title={
        <>
          Olá, <em className="font-display text-[1.15em] font-normal text-gold">{user?.firstName ?? "você"}</em>
        </>
      }
      description="Seu resumo financeiro aparece aqui."
      actions={<NewTransactionButton />}
    />
  );
}
