"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav";

/** Navegação inferior no celular, com o botão central de novo lançamento. */
export function TabBar() {
  const pathname = usePathname();
  const [first, second, ...rest] = NAV_ITEMS;
  const item = ({ href, label, icon: Icon }: (typeof NAV_ITEMS)[number]) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex w-16 flex-col items-center gap-1 text-[11px] text-muted-foreground",
          active && "text-gold",
        )}
      >
        <Icon className="size-5" strokeWidth={1.7} />
        {label.split(" ")[0]}
      </Link>
    );
  };
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-40 flex items-start justify-around border-t border-border bg-card/90 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),12px)] backdrop-blur-md lg:hidden"
    >
      {item(first)}
      {item(second)}
      <Link
        href="/lancamentos/novo"
        aria-label="Novo lançamento"
        className="bg-gold-gradient -mt-6 grid size-13 place-items-center rounded-2xl text-primary-foreground shadow-[0_12px_24px_-10px_var(--gold)]"
      >
        <Plus className="size-6" strokeWidth={2.2} />
      </Link>
      {rest.map(item)}
    </nav>
  );
}
