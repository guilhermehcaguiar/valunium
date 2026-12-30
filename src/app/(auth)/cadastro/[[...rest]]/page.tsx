import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCardSkeleton } from "@/components/auth/auth-card-skeleton";

export const metadata: Metadata = { title: "Criar conta" };

export default function Page() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignUp routing="path" path="/cadastro" signInUrl="/entrar" />
    </Suspense>
  );
}
