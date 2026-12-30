import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCardSkeleton } from "@/components/auth/auth-card-skeleton";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignIn routing="path" path="/entrar" signUpUrl="/cadastro" />
    </Suspense>
  );
}
