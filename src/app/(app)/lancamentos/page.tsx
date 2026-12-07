import { Suspense } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, List } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { NewTransactionButton, PageHeader } from "@/components/app-shell/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { balanceEffect } from "@/domain/balance/balance";
import {
  civilToday,
  dayLabel,
  isReferenceMonth,
  monthLabel,
  referenceMonth,
  shiftMonth,
} from "@/domain/dates/dates";
import { formatMoney, type Money } from "@/domain/money/money";
import {
  filterTransactions,
  parseTransactionFilters,
  type TransactionFilters as Filters,
} from "@/domain/transactions/filters";
import { groupTransactionsByDay, summarizeMonth } from "@/domain/transactions/transactions";
import { ConfirmScheduled } from "@/features/recurrences/confirm-scheduled";
import { TransactionFilters } from "@/features/transactions/transaction-filters";
import { TransactionRowActions } from "@/features/transactions/transaction-row-actions";
import { cn } from "@/lib/utils";
import { requireUserId } from "@/server/auth";
import { ensureRecurrenceHorizon } from "@/server/recurrences";
import { listTransactionOptions } from "@/server/transaction-options";
import { listTransactionsByMonth } from "@/server/transactions";

import Loading from "../loading";

function monthHref(month: string, filters: Filters) {
  const params = new URLSearchParams({ mes: month });
  if (filters.q) params.set("q", filters.q);
  if (filters.kind) params.set("tipo", filters.kind);
  if (filters.accountId) params.set("conta", filters.accountId);
  if (filters.categoryId) params.set("categoria", filters.categoryId);
  if (filters.status) params.set("status", filters.status);
  return `/lancamentos?${params}`;
}

function signedAmount(amount: Money) {
  return `${amount.amount > 0 ? "+" : ""}${formatMoney(amount)}`;
}

function valueColor(amount: Money) {
  return amount.amount > 0 ? "text-positive" : amount.amount < 0 ? "text-negative" : "";
}

export default function Page({ searchParams }: PageProps<"/lancamentos">) {
  return (
    <Suspense fallback={<Loading />}>
      <TransactionsPage searchParams={searchParams} />
    </Suspense>
  );
}

async function TransactionsPage({ searchParams }: Pick<PageProps<"/lancamentos">, "searchParams">) {
  const [userId, params] = await Promise.all([requireUserId(), searchParams]);
  const { mes } = params;
  await connection();
  const today = civilToday(new Date());
  const month = typeof mes === "string" && isReferenceMonth(mes) ? mes : referenceMonth(today);
  const filters = parseTransactionFilters(params, today);
  const active = Boolean(
    filters.q || filters.kind || filters.accountId || filters.categoryId || filters.status,
  );
  await ensureRecurrenceHorizon(userId);
  const [entries, options] = await Promise.all([
    listTransactionsByMonth(userId, month),
    listTransactionOptions(userId),
  ]);
  const filtered = filterTransactions(entries, filters);
  const summary = summarizeMonth(filtered);
  const groups = groupTransactionsByDay(filtered);
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);

  return (
    <>
      <PageHeader title="Lançamentos" actions={<NewTransactionButton />} />
      <div className="grid gap-5">
        <div className="bg-card flex w-fit max-w-full items-center gap-1 rounded-xl border p-1">
          {previous && (
            <Link
              href={monthHref(previous, filters)}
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
              href={monthHref(next, filters)}
              aria-label="Próximo mês"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <ChevronRight />
            </Link>
          )}
        </div>

        <dl
          aria-label="Resumo do mês"
          className="bg-card shadow-card grid grid-cols-2 rounded-2xl border sm:grid-cols-3"
        >
          {(
            [
              ["Receitas", summary.income, "text-positive"],
              ["Despesas", summary.expense, "text-negative"],
              ["Resultado", summary.result, valueColor(summary.result)],
            ] as const
          ).map(([label, value, color]) => (
            <div
              key={label}
              className="min-w-0 px-4 py-3 last:col-span-2 last:border-t sm:px-5 sm:py-4 sm:not-first:border-l sm:last:col-span-1 sm:last:border-t-0"
            >
              <dt className="text-muted-foreground text-sm">{label}</dt>
              <dd
                className={cn("tabular font-display text-2xl wrap-break-word sm:text-3xl", color)}
              >
                {formatMoney(value)}
              </dd>
            </div>
          ))}
        </dl>

        <TransactionFilters
          filters={filters}
          month={month}
          accounts={options.allAccounts}
          categories={options.categories}
        />
        {active && (
          <p className="text-muted-foreground text-sm">
            {filtered.length} {filtered.length === 1 ? "lançamento" : "lançamentos"} ·{" "}
            <Link className="text-foreground underline" href={`/lancamentos?mes=${month}`}>
              Limpar filtros
            </Link>
          </p>
        )}

        {groups.length === 0 ? (
          <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed px-4 py-12 text-center">
            <List aria-hidden="true" className="text-muted-foreground size-5" />
            <p className="font-medium">
              Nenhum lançamento {active ? "com estes filtros" : "neste mês"}.
            </p>
          </div>
        ) : (
          groups.map(({ date, entries, total }) => (
            <section key={date} aria-labelledby={`day-${date}`} className="min-w-0">
              <header className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
                <h2 id={`day-${date}`} className="text-sm font-medium">
                  <time dateTime={date}>{dayLabel(date, today)}</time>
                </h2>
                <span className={cn("tabular text-sm", valueColor(total))}>
                  {signedAmount(total)}
                </span>
              </header>
              <ul className="bg-card shadow-card divide-y rounded-2xl border">
                {entries.map((entry) => {
                  const effect = balanceEffect({ ...entry, status: "posted" });
                  const Icon = effect.amount > 0 ? ArrowDownLeft : ArrowUpRight;
                  // Recorrência nunca fica em cartão: item de série sem fatura é recorrência
                  // (editado com escopo); parcelas (com fatura) ficam para o fluxo delas.
                  const recurrenceItem = !!entry.seriesId;
                  const editable =
                    recurrenceItem ||
                    (entry.status === "posted" &&
                      !entry.seriesId &&
                      (entry.transferGroupId !== null ||
                        entry.kind === "expense" ||
                        entry.kind === "income" ||
                        entry.kind === "refund"));
                  const isAdjustment =
                    entry.kind === "adjustment_in" || entry.kind === "adjustment_out";
                  const transferOut = entry.kind === "transfer_out";
                  const transferRoute = entry.transferGroupId
                    ? `${entry.transferSourceName ?? entry.accountName} → ${entry.transferDestinationName ?? "conta removida"}`
                    : null;
                  return (
                    <li
                      key={entry.id}
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-2 px-3 py-3 sm:flex sm:gap-3 sm:px-4"
                    >
                      <span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-lg">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 sm:flex-1">
                        <p className="text-sm font-medium wrap-break-word">
                          {isAdjustment ? "Ajuste de saldo" : entry.description}
                        </p>
                        <p className="text-muted-foreground text-xs wrap-break-word">
                          {[
                            !isAdjustment && entry.parentName,
                            !isAdjustment && entry.categoryName,
                            transferRoute ? `Transferência · ${transferRoute}` : entry.accountName,
                            entry.status === "scheduled" &&
                              (entry.date < today ? "Em atraso" : "Previsto"),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "tabular col-start-2 row-start-2 text-sm font-medium sm:shrink-0",
                          transferRoute ? "text-muted-foreground" : valueColor(effect),
                        )}
                      >
                        {transferRoute ? formatMoney(entry.amount) : signedAmount(effect)}
                      </span>
                      {entry.status === "scheduled" && (
                        <ConfirmScheduled
                          id={entry.id}
                          date={entry.date}
                          amount={entry.amount.amount}
                        />
                      )}
                      {editable && (!entry.transferGroupId || transferOut) && (
                        <div className="col-start-3 row-span-2 row-start-1">
                          <TransactionRowActions
                            transaction={entry}
                            options={options}
                            month={month}
                            today={today}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}
