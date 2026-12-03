import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell/app-shell";
import { requireUserId } from "@/server/auth";
import { ensureUserSetup } from "@/server/onboarding";

/** Garante sessão e onboarding antes de renderizar o conteúdo de qualquer tela do app. */
async function AuthGate({ children }: { children: React.ReactNode }) {
  await connection();
  const userId = await requireUserId();
  await ensureUserSetup(userId);
  return <>{children}</>;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-card/60" aria-busy="true" />}>
        <AuthGate>{children}</AuthGate>
      </Suspense>
    </AppShell>
  );
}
