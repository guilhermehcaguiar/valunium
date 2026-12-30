import { Suspense } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { NewTransactionButton, PageHeader } from "@/components/app-shell/app-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  isReferenceMonth,
  monthLabel,
  referenceMonth,
  shiftMonth,
  civilToday,
  formatDate,
} from "@/domain/dates/dates";
import { formatMoney, money, type Currency, type Money } from "@/domain/money/money";
import { categorySpendingPercentage } from "@/domain/dashboard/category-spending";
import { NamePrompt } from "@/features/profile/name-prompt";
import { ConfirmScheduled } from "@/features/recurrences/confirm-scheduled";
import { cn } from "@/lib/utils";
import { getDashboardSummary } from "@/server/dashboard";
import { requireUserId } from "@/server/auth";
import { listBudgets } from "@/server/budgets";
import { evaluateNotifications, listNotifications } from "@/server/notifications";
import { markReadAction } from "@/features/notifications/actions";
import Loading from "../loading";

export const metadata: Metadata = { title: "Visão geral" };

export default function DashboardPage({ searchParams }: PageProps<"/painel">) {
  return (
    <Suspense fallback={<Loading />}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  const [userId, params, user] = await Promise.all([requireUserId(), searchParams, currentUser()]);
  await connection();
  const today = civilToday(new Date());
  const month =
    typeof params.mes === "string" && isReferenceMonth(params.mes)
      ? params.mes
      : referenceMonth(today);
  const summary = await getDashboardSummary(userId, month);
  await evaluateNotifications(userId);
  const [budgets, alerts] = await Promise.all([
    listBudgets(userId, month),
    listNotifications(userId),
  ]);
  const alert = alerts.find((item) => !item.readAt);
  const showAllCategories = params.categorias === "todas";
  const showAllStatements = params.faturas === "todas";
  const categoryItems = showAllCategories
    ? summary.categorySpending.categories
    : summary.categorySpending.categories.slice(0, 4);
  const scheduled = summary.scheduled
    .filter((entry) => referenceMonth(entry.date) === month)
    .sort((a, b) => a.date.localeCompare(b.date));
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);

  return (
    <>
      <PageHeader
        title={
          <>
            Olá,{" "}
            <em className="font-display text-gold text-[1.15em] font-normal">
              {user?.firstName ?? "você"}
            </em>
          </>
        }
        description="Seu resumo financeiro aparece aqui."
        actions={<NewTransactionButton />}
      />
      {alert && (
        <section
          className="bg-card mb-5 flex flex-wrap items-center gap-3 rounded-2xl border p-5"
          aria-label="Alerta"
        >
          <Link className="flex-1 hover:underline" href={alert.href}>
            {alert.title}
          </Link>
          <form action={markReadAction}>
            <input type="hidden" name="id" value={alert.id} />
            <button className="rounded border px-3 py-1">Dispensar</button>
          </form>
        </section>
      )}
      {!summary.hasAccounts ? (
        <section
          className="bg-card shadow-card rounded-2xl border p-5 sm:p-6"
          aria-label="Boas-vindas"
        >
          <h2 className="text-lg font-medium">Boas-vindas ao Valunium</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Comece organizando suas finanças em três passos.
          </p>
          <ol className="mt-5 space-y-3 text-sm">
            <li>
              <Link className="text-gold hover:underline" href="/contas">
                1. Crie sua primeira conta
              </Link>
            </li>
            <li>
              <Link className="text-gold hover:underline" href="/lancamentos/novo">
                2. Registre um lançamento
              </Link>
            </li>
            <li>
              <Link className="text-gold hover:underline" href="/orcamentos">
                3. Defina um orçamento
              </Link>
            </li>
          </ol>
        </section>
      ) : (
        <div className="grid gap-5">
          {!user?.firstName && <NamePrompt />}
          <nav
            aria-label="Selecionar mês"
            className="bg-card flex w-fit max-w-full items-center gap-1 rounded-xl border p-1"
          >
            {previous && (
              <Link
                href={`/painel?mes=${previous}`}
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
                href={`/painel?mes=${next}`}
                aria-label="Próximo mês"
                className={buttonVariants({ variant: "ghost", size: "icon" })}
              >
                <ChevronRight />
              </Link>
            )}
          </nav>
          <section
            aria-label="Resumo do mês"
            className="bg-card shadow-card rounded-2xl border p-5 sm:p-6"
          >
            <p className="text-muted-foreground text-sm">Saldo total</p>
            <p
              className={cn(
                "tabular font-display text-4xl wrap-break-word sm:text-5xl",
                valueColor(summary.totalBalance),
              )}
            >
              {formatMoney(summary.totalBalance)}
            </p>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t pt-4 sm:gap-4">
              {(
                [
                  ["Receitas", summary.month.income, "text-positive"],
                  ["Despesas", summary.month.expense, "text-negative"],
                  ["Resultado", summary.month.result, valueColor(summary.month.result)],
                ] as const
              ).map(([label, value, color]) => (
                <div key={label}>
                  <dt className="text-muted-foreground text-xs sm:text-sm">{label}</dt>
                  <dd
                    className={cn("tabular text-sm font-medium wrap-break-word sm:text-xl", color)}
                  >
                    {formatMoney(value)}
                  </dd>
                </div>
              ))}
            </dl>
            {month >= referenceMonth(today) && (
              <p className="text-muted-foreground mt-4 text-sm">
                Previsto para o fim do mês:{" "}
                <span className="tabular">{formatMoney(summary.projectedBalance)}</span>
              </p>
            )}
          </section>
          <section
            aria-label="Gastos por categoria"
            className="bg-card shadow-card rounded-2xl border p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-medium">Gastos por categoria</h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  {showAllCategories ? "Todas as categorias do mês" : "Maiores despesas do mês"}
                </p>
              </div>
              {summary.categorySpending.categories.length > 0 && (
                <Link
                  href={`/painel?mes=${month}${showAllCategories ? "" : "&categorias=todas"}`}
                  className="text-gold shrink-0 text-sm font-medium hover:underline"
                >
                  {showAllCategories ? "Ver principais" : "Ver todas"}
                </Link>
              )}
            </div>
            {categoryItems.length === 0 ? (
              <p className="text-muted-foreground mt-6 text-sm">Nenhuma despesa neste mês.</p>
            ) : (
              <ul className="mt-6 space-y-5">
                {categoryItems.map((category) => {
                  const budget = budgets.find((item) => item.category.id === category.id);
                  const percentage =
                    budget?.progress?.percentage ??
                    categorySpendingPercentage(
                      category.amount.amount,
                      summary.categorySpending.categories.map((item) => item.amount.amount),
                    );
                  return (
                    <li key={category.id}>
                      <Link
                        href={`/lancamentos?mes=${month}&categoria=${category.id}`}
                        className="flex items-center justify-between gap-4 text-sm hover:underline"
                      >
                        <span className="min-w-0 truncate font-medium">{category.name}</span>
                        <span className="tabular shrink-0">
                          {formatMoney(category.amount)}
                          {budget?.limit != null && ` de ${formatMoney(money(budget.limit))}`}
                        </span>
                      </Link>
                      <div className="mt-2 flex items-center gap-3">
                        <div
                          role="progressbar"
                          aria-label={`${category.name}: ${percentage}%`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={percentage}
                          className="bg-muted h-2 min-w-0 flex-1 overflow-hidden rounded-full"
                        >
                          <div
                            className="bg-gold h-full rounded-full"
                            style={{
                              width: `${percentage}%`,
                            }}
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
            )}
            <p className="text-muted-foreground mt-5 border-t pt-4 text-sm">
              Total de despesas{" "}
              <span className="tabular text-foreground float-right font-medium">
                {formatMoney(summary.categorySpending.total)}
              </span>
            </p>
          </section>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section
              aria-label="A confirmar"
              className="bg-card shadow-card rounded-2xl border p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-medium">A confirmar</h2>
                {scheduled.length > 0 && (
                  <Link
                    href={`/lancamentos?status=scheduled&mes=${month}`}
                    className="text-muted-foreground text-sm hover:underline"
                  >
                    Ver todos
                  </Link>
                )}
              </div>
              {scheduled.length === 0 ? (
                <p className="text-muted-foreground mt-4 text-sm">Nenhum previsto a confirmar.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {scheduled.slice(0, 3).map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p>{entry.description}</p>
                        <p className="text-muted-foreground text-sm">
                          {entry.date < today ? "Em atraso · " : ""}
                          {formatDate(entry.date)} ·{" "}
                          {formatMoney(money(entry.amount, entry.currency as Currency))}
                        </p>
                      </div>
                      <ConfirmScheduled id={entry.id} amount={entry.amount} date={entry.date} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section
              aria-label="Faturas"
              className="bg-card shadow-card rounded-2xl border p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-medium">Faturas abertas</h2>
                {summary.statements.length > 3 && (
                  <Link
                    href={`/painel?mes=${month}${showAllStatements ? "" : "&faturas=todas"}`}
                    className="text-muted-foreground text-sm hover:underline"
                  >
                    {showAllStatements ? "Ver menos" : `Ver todas (${summary.statements.length})`}
                  </Link>
                )}
              </div>
              {summary.statements.length === 0 ? (
                <p className="text-muted-foreground mt-4 text-sm">Nenhuma fatura pendente.</p>
              ) : (
                <ul className="mt-4 divide-y">
                  {(showAllStatements ? summary.statements : summary.statements.slice(0, 3)).map(
                    (item) => (
                      <li key={item.id} className="py-3">
                        <Link
                          href={`/faturas?conta=${item.accountId}&mes=${item.referenceMonth}`}
                          className="flex flex-wrap justify-between gap-3 hover:underline"
                        >
                          <span>
                            {item.accountName}
                            <br />
                            <span className="text-muted-foreground text-sm">
                              Vencimento: {formatDate(item.dueDate)}
                            </span>
                          </span>
                          <span className="tabular text-right text-sm">
                            Restante: {formatMoney(money(item.total - item.paid))}
                          </span>
                        </Link>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}

function valueColor(amount: Money) {
  return amount.amount > 0 ? "text-positive" : amount.amount < 0 ? "text-negative" : "";
}
