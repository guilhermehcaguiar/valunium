import { Suspense } from "react";
import { ChevronLeft, ChevronRight, PiggyBank } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell/app-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  civilToday,
  isReferenceMonth,
  monthLabel,
  referenceMonth,
  shiftMonth,
} from "@/domain/dates/dates";
import { formatMoney, money, toInputText } from "@/domain/money/money";
import { BudgetDialog, RemoveBudgetButton } from "@/features/budgets/budget-dialog";
import { cn } from "@/lib/utils";
import { requireUserId } from "@/server/auth";
import { listBudgets } from "@/server/budgets";
import Loading from "../loading";

export const metadata: Metadata = { title: "Orçamentos" };

export default function Page({ searchParams }: PageProps<"/orcamentos">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

function barColor(percentage: number) {
  if (percentage >= 100) return "bg-negative";
  if (percentage >= 80) return "bg-amber-500";
  return "bg-gold";
}

async function Content({ searchParams }: Pick<PageProps<"/orcamentos">, "searchParams">) {
  const [userId, params] = await Promise.all([requireUserId(), searchParams]);
  await connection();
  const month =
    typeof params.mes === "string" && isReferenceMonth(params.mes)
      ? params.mes
      : referenceMonth(civilToday(new Date()));
  const items = await listBudgets(userId, month);

  const names = new Map(items.map(({ category }) => [category.id, category.name]));
  const label = (category: (typeof items)[number]["category"]) =>
    category.parentId && names.has(category.parentId)
      ? `${names.get(category.parentId)} › ${category.name}`
      : category.name;
  const budgeted = items
    .filter((item) => item.limit !== null && item.progress)
    .sort((a, b) => (b.progress?.percentage ?? 0) - (a.progress?.percentage ?? 0));
  const options = items
    .filter((item) => item.limit === null)
    .map(({ category }) => ({ id: category.id, label: label(category) }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  const totalLimit = budgeted.reduce((sum, item) => sum + (item.limit ?? 0), 0);
  const totalSpent = budgeted.reduce((sum, item) => sum + (item.progress?.spent ?? 0), 0);
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);

  return (
    <>
      <PageHeader
        title="Orçamentos"
        description="Quanto você quer gastar por categoria em cada mês."
        actions={<BudgetDialog options={options} trigger="new" />}
      />
      <div className="grid gap-5">
        <nav
          aria-label="Selecionar mês"
          className="bg-card flex w-fit max-w-full items-center gap-1 rounded-xl border p-1"
        >
          {previous && (
            <Link
              href={`/orcamentos?mes=${previous}`}
              aria-label="Mês anterior"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <ChevronLeft />
            </Link>
          )}
          <span className="px-2 text-center text-sm font-medium first-letter:uppercase">
            {monthLabel(month)}
          </span>
          {next && (
            <Link
              href={`/orcamentos?mes=${next}`}
              aria-label="Próximo mês"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <ChevronRight />
            </Link>
          )}
        </nav>

        {budgeted.length === 0 ? (
          <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed px-4 py-12 text-center">
            <PiggyBank aria-hidden="true" className="text-muted-foreground size-5" />
            <p className="font-medium">Nenhum orçamento definido.</p>
            <p className="text-muted-foreground max-w-sm text-sm">
              Escolha uma categoria e um limite mensal. Avisamos quando você chegar a 80% e a 100%.
            </p>
          </div>
        ) : (
          <>
            <section
              aria-label="Resumo dos orçamentos"
              className="bg-card shadow-card grid grid-cols-3 gap-3 rounded-2xl border p-5 sm:p-6"
            >
              {(
                [
                  ["Orçado", totalLimit, ""],
                  ["Gasto", totalSpent, "text-negative"],
                  [
                    "Restante",
                    totalLimit - totalSpent,
                    totalLimit - totalSpent < 0 ? "text-negative" : "text-positive",
                  ],
                ] as const
              ).map(([title, value, color]) => (
                <div key={title} className="min-w-0">
                  <p className="text-muted-foreground text-xs sm:text-sm">{title}</p>
                  <p
                    className={cn("tabular text-sm font-medium wrap-break-word sm:text-xl", color)}
                  >
                    {formatMoney(money(value))}
                  </p>
                </div>
              ))}
            </section>
            <ul
              aria-label="Orçamentos por categoria"
              className="bg-card shadow-card divide-y rounded-2xl border"
            >
              {budgeted.map(({ category, limit, progress }) => {
                const name = label(category);
                const percentage = progress!.percentage;
                const remaining = limit! - progress!.spent;
                return (
                  <li key={category.id} className="px-4 py-4 sm:px-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/lancamentos?mes=${month}&categoria=${category.id}`}
                          className="font-medium wrap-break-word hover:underline"
                        >
                          {name}
                        </Link>
                        <p className="text-muted-foreground tabular text-sm">
                          {formatMoney(money(progress!.spent))} de {formatMoney(money(limit!))}
                          {" · "}
                          {remaining >= 0 ? (
                            <>restam {formatMoney(money(remaining))}</>
                          ) : (
                            <span className="text-negative">
                              {formatMoney(money(-remaining))} acima
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <BudgetDialog
                          options={[]}
                          trigger="edit"
                          editing={{
                            categoryId: category.id,
                            label: name,
                            amountText: toInputText(limit!),
                          }}
                        />
                        <RemoveBudgetButton categoryId={category.id} label={name} />
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div
                        role="progressbar"
                        aria-label={`${name}: ${percentage}%`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.min(percentage, 100)}
                        className="bg-muted h-2 min-w-0 flex-1 overflow-hidden rounded-full"
                      >
                        <div
                          className={cn("h-full rounded-full", barColor(percentage))}
                          style={{ width: `${Math.min(percentage, 100)}%` }}
                        />
                      </div>
                      <span className="text-muted-foreground tabular w-10 text-right text-xs">
                        {percentage}%
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
