import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell/app-shell";
import { requireUserId } from "@/server/auth";
import { extendRecurrenceHorizon } from "@/server/recurrences";
import { ensureUserSetup } from "@/server/onboarding";
import { evaluateNotifications } from "@/server/notifications";

/** Garante sessão e onboarding antes de renderizar o conteúdo de qualquer tela do app. */
async function AuthGate({ children }: { children: React.ReactNode }) {
  await connection();
  const userId = await requireUserId();
  await ensureUserSetup(userId);
  await extendRecurrenceHorizon(userId);
  await evaluateNotifications(userId);
  return <>{children}</>;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell>
      <Suspense
        fallback={<div className="bg-card/60 h-40 animate-pulse rounded-2xl" aria-busy="true" />}
      >
        <AuthGate>{children}</AuthGate>
      </Suspense>
    </AppShell>
  );
}
