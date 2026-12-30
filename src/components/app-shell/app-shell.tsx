import { UserButton } from "@clerk/nextjs";
import { Plus } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { NotificationBell } from "@/features/notifications/notification-bell";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SidebarNav } from "./sidebar-nav";
import { TabBar } from "./tab-bar";

/** Moldura do app: sidebar no desktop, barra superior + tab bar no celular. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid min-h-svh w-full max-w-[1480px] grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-svh flex-col gap-7 border-r border-sidebar-border px-4 py-6 lg:flex">
        <Link href="/painel" className="px-2" aria-label="Valunium — visão geral">
          <Logo />
        </Link>
        <div className="flex flex-col gap-2">
          <span className="px-2.5 text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
            Finanças
          </span>
          <SidebarNav />
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-2.5">
          {/* Sem nome no Clerk, o rótulo é o e-mail: precisa encolher e truncar para não vazar do card. */}
          <div className="flex min-w-0 flex-1">
            <UserButton
              showName
              appearance={{
                elements: {
                  rootBox: "min-w-0 max-w-full",
                  userButtonTrigger: "min-w-0 max-w-full",
                  userButtonBox: "flex-row-reverse min-w-0 max-w-full",
                  userButtonOuterIdentifier: "min-w-0 truncate",
                  avatarBox: "shrink-0",
                },
              }}
            />
          </div>
          <NotificationBell />
          <ThemeToggle />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md lg:hidden">
          <Link href="/painel" aria-label="Valunium — visão geral">
            <Logo size={26} />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <ThemeToggle />
            <UserButton />
          </div>
        </header>
        <main className="flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-6 lg:pb-12">{children}</main>
      </div>
      <TabBar />
    </div>
  );
}

/** Cabeçalho padrão das telas: título, descrição e ações. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="ml-auto flex items-center gap-2">{actions}</div>
    </div>
  );
}

/** Botão dourado "Novo lançamento" (escondido no celular, onde existe o botão da tab bar). */
export function NewTransactionButton({ className }: { className?: string }) {
  return (
    <Link
      href="/lancamentos/novo"
      className={cn(buttonVariants({ size: "lg" }), "hidden h-10 px-4 lg:inline-flex", className)}
    >
      <Plus /> Novo lançamento
    </Link>
  );
}
