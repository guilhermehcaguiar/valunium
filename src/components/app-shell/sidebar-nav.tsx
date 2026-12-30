"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_GROUPS, NAV_ITEMS } from "./nav";

export function SidebarNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex min-h-0 flex-col gap-5 overflow-y-auto">
      {NAV_GROUPS.map((group) => (
        <div key={group} className="flex flex-col gap-0.5">
          <span className="text-muted-foreground px-2.5 pb-1.5 text-[11px] tracking-[0.08em] uppercase">
            {group}
          </span>
          {NAV_ITEMS.filter((item) => item.group === group).map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                  active &&
                    "bg-sidebar-accent text-sidebar-accent-foreground ring-sidebar-border before:bg-gold ring-1 before:absolute before:inset-y-2 before:-left-4 before:w-[3px] before:rounded-r",
                )}
              >
                <Icon className={cn("size-[18px]", active && "text-gold")} strokeWidth={1.7} />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
