import { UserButton } from "@clerk/nextjs";
import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Visão geral" };

export default async function DashboardPage() {
  const user = await currentUser();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4">
      <UserButton />
      <h1 className="text-2xl font-medium">
        Olá, <em className="font-display text-gold">{user?.firstName ?? "você"}</em>
      </h1>
    </main>
  );
}
