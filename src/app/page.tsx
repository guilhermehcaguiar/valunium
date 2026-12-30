import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: { absolute: "Valunium — controle financeiro pessoal" },
  description: "Controle suas contas, cartões, parcelas e recorrências com clareza no Valunium.",
};

async function AuthRedirect() {
  const { userId } = await auth();
  if (userId) redirect("/painel");
  return null;
}

export default function Home() {
  return (
    <>
      <Suspense fallback={null}>
        <AuthRedirect />
      </Suspense>
      <LandingPage />
    </>
  );
}
