"use client";

import { MoreHorizontal, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, type NavItem } from "./nav";

export function TabBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const primary = NAV_ITEMS.filter((item) => item.mobile === "primary");
  const more = NAV_ITEMS.filter((item) => item.mobile === "more");
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const item = ({ href, label, icon: Icon }: NavItem) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(href) ? "page" : undefined}
      className={cn(
        "text-muted-foreground flex min-w-0 flex-1 flex-col items-center gap-1 text-center text-[10px] leading-tight",
        isActive(href) && "text-gold",
      )}
    >
      <Icon className="size-5" strokeWidth={1.7} />
      <span>{label}</span>
    </Link>
  );
  return (
    <nav
      aria-label="Principal"
      className="border-border bg-card/90 fixed inset-x-0 bottom-0 z-40 flex items-start justify-around border-t px-1 pt-2 pb-[max(env(safe-area-inset-bottom),12px)] backdrop-blur-md lg:hidden"
    >
      {primary.slice(0, 2).map(item)}
      <Link
        href="/lancamentos/novo"
        aria-label="Novo lançamento"
        className="bg-gold-gradient text-primary-foreground -mt-6 grid size-13 shrink-0 place-items-center rounded-2xl shadow-[0_12px_24px_-10px_var(--gold)]"
      >
        <Plus className="size-6" strokeWidth={2.2} />
      </Link>
      {primary.slice(2).map(item)}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          className={cn(
            "text-muted-foreground flex min-w-0 flex-1 flex-col items-center gap-1 text-[10px] leading-tight",
            more.some(({ href }) => isActive(href)) && "text-gold",
          )}
          aria-current={more.some(({ href }) => isActive(href)) ? "page" : undefined}
        >
          <MoreHorizontal className="size-5" strokeWidth={1.7} /> Mais
        </DialogTrigger>
        <DialogContent className="top-auto bottom-0 left-0 max-w-none translate-x-0 translate-y-0 rounded-b-none pb-[max(env(safe-area-inset-bottom),16px)] sm:max-w-none">
          <DialogTitle>Mais</DialogTitle>
          <DialogDescription>Acesse os outros destinos.</DialogDescription>
          <div className="grid grid-cols-1 gap-1">
            {more.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={isActive(href) ? "page" : undefined}
                className={cn(
                  "hover:bg-accent flex items-center gap-3 rounded-lg px-3 py-3",
                  isActive(href) && "text-gold",
                )}
              >
                <Icon className="size-5" strokeWidth={1.7} /> {label}
              </Link>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </nav>
  );
}
