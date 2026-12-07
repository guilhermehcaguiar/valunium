"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CategoryTreeItem } from "@/domain/categories/tree";
import type { TransactionFilters as Filters } from "@/domain/transactions/filters";
import { cn } from "@/lib/utils";

type Option = { id: string; name: string };

export function TransactionFilters({
  filters,
  month,
  accounts,
  categories,
}: {
  filters: Filters;
  month: string;
  accounts: Option[];
  categories: CategoryTreeItem[];
}) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searchInput.current && document.activeElement !== searchInput.current) {
      searchInput.current.value = filters.q ?? "";
    }
  }, [filters.q]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function update(key: string, value: string) {
    const params = new URLSearchParams(window.location.search);
    params.set("mes", month);
    if (value) params.set(key, value);
    else params.delete(key);
    router.replace(`/lancamentos?${params}`, { scroll: false });
  }
  function typeHref(value: string) {
    const params = new URLSearchParams();
    params.set("mes", month);
    if (filters.q) params.set("q", filters.q);
    if (filters.accountId) params.set("conta", filters.accountId);
    if (filters.categoryId) params.set("categoria", filters.categoryId);
    if (filters.status) params.set("status", filters.status);
    if (value) params.set("tipo", value);
    return `/lancamentos?${params}`;
  }
  const accountItems = [
    { value: "all", label: "Todas as contas" },
    ...accounts.map(({ id, name }) => ({ value: id, label: name })),
  ];
  const categoryItems = [
    { value: "all", label: "Todas as categorias" },
    ...categories.flatMap((category) => [
      { value: category.id, label: category.name },
      ...category.children.map((child) => ({
        value: child.id,
        label: `${category.name} › ${child.name}`,
      })),
    ]),
  ];
  const statusItems = [
    { value: "all", label: "Todos os status" },
    { value: "posted", label: "Efetivados" },
    { value: "scheduled", label: "Previstos" },
    { value: "overdue", label: "Em atraso" },
  ];
  return (
    <div className="grid gap-3">
      <nav
        aria-label="Filtrar lançamentos"
        className="bg-card flex w-fit max-w-full flex-wrap gap-1 rounded-xl border p-1"
      >
        {[
          ["", "Todos"],
          ["income", "Receitas"],
          ["expense", "Despesas"],
          ["transfer", "Transferências"],
        ].map(([value, label]) => (
          <Link
            key={label}
            href={typeHref(value)}
            aria-current={(filters.kind ?? "") === value ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: "ghost" }),
              (filters.kind ?? "") === value && "bg-accent text-accent-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          ref={searchInput}
          aria-label="Buscar lançamentos"
          placeholder="Buscar descrição"
          defaultValue={filters.q ?? ""}
          onChange={(event) => {
            const value = event.target.value;
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => update("q", value.trim()), 300);
          }}
        />
        <Select
          name="conta"
          items={accountItems}
          value={filters.accountId ?? "all"}
          onValueChange={(value) => update("conta", value === "all" ? "" : (value ?? ""))}
        >
          <SelectTrigger aria-label="Conta" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {accountItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          name="categoria"
          items={categoryItems}
          value={filters.categoryId ?? "all"}
          onValueChange={(value) => update("categoria", value === "all" ? "" : (value ?? ""))}
        >
          <SelectTrigger aria-label="Categoria" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {categoryItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          name="status"
          items={statusItems}
          value={filters.status ?? "all"}
          onValueChange={(value) => update("status", value === "all" ? "" : (value ?? ""))}
        >
          <SelectTrigger aria-label="Status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
