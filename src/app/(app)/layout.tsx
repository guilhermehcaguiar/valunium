import { Suspense } from "react";
import { requireUserId } from "@/server/auth";
import { ensureUserSetup } from "@/server/onboarding";

/** Garante sessão e onboarding antes de renderizar qualquer tela do app. */
async function AuthGate({ children }: { children: React.ReactNode }) {
  const userId = await requireUserId();
  await ensureUserSetup(userId);
  return <>{children}</>;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
      <AuthGate>{children}</AuthGate>
    </Suspense>
  );
}
