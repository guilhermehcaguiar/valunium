import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { z } from "zod";
import { PageHeader } from "@/components/app-shell/app-shell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  civilToday,
  formatDate,
  isReferenceMonth,
  monthLabel,
  shiftMonth,
} from "@/domain/dates/dates";
import { formatMoney, money, toInputText } from "@/domain/money/money";
import { PayStatement } from "@/features/statements/pay-statement";
import { cn } from "@/lib/utils";
import { listAccounts } from "@/server/accounts";
import { requireUserId } from "@/server/auth";
import { getStatement } from "@/server/statements";
import Loading from "../loading";

export default function StatementsPage({ searchParams }: PageProps<"/faturas">) {
  return (
    <Suspense fallback={<Loading />}>
      <StatementsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function StatementsContent({ searchParams }: Pick<PageProps<"/faturas">, "searchParams">) {
  const [userId, params] = await Promise.all([requireUserId(), searchParams]);
  await connection();
  const today = civilToday(new Date());
  const requestedMonth =
    typeof params.mes === "string" && isReferenceMonth(params.mes) ? params.mes : null;
  const accounts = await listAccounts(userId);
  const cards = accounts.filter((account) => account.type === "credit_card");
  if (!cards.length && params.conta === undefined)
    return (
      <>
        <PageHeader title="Faturas" />
        <div className="rounded-2xl border border-dashed px-4 py-12 text-center">
          <p className="mb-4">Você ainda não tem um cartão de crédito.</p>
          <Link href="/contas" className={buttonVariants()}>
            Criar cartão
          </Link>
        </div>
      </>
    );
  const cardId =
    params.conta === undefined
      ? cards[0]?.id
      : typeof params.conta === "string" && z.uuid().safeParse(params.conta).success
        ? params.conta
        : undefined;
  const statement =
    cardId && cards.some((card) => card.id === cardId)
      ? await getStatement(userId, cardId, requestedMonth, today)
      : null;
  if (!statement)
    return <PageHeader title="Faturas" description="Cartão não encontrado ou sem configuração." />;
  const sources = accounts
    .filter((account) => account.type !== "credit_card")
    .map(({ id, name }) => ({ id, name }));
  const month = requestedMonth ?? statement.dates.closingDate.slice(0, 7);
  const url = (id: string, m: string) => `/faturas?conta=${id}&mes=${m}`;
  const previous = shiftMonth(month, -1),
    next = shiftMonth(month, 1);
  const partial = statement.paid.amount > 0 && statement.paid.amount < statement.total.amount;
  const status = { open: "Aberta", closed: "Fechada", paid: "Paga" }[statement.status];
  const limit = statement.account.creditLimit!;
  const used = statement.availableLimit ? limit - statement.availableLimit.amount : 0;
  const percent = limit > 0 ? Math.max(0, Math.min(100, (used / limit) * 100)) : 0;
  return (
    <>
      <PageHeader title="Faturas" description={statement.account.name} />
      <div className="grid gap-5">
        {cards.length > 1 && (
          <nav
            aria-label="Selecionar cartão"
            className="bg-card flex w-fit max-w-full flex-wrap gap-1 rounded-xl border p-1"
          >
            {cards.map((card) => (
              <Link
                key={card.id}
                href={url(card.id, month)}
                aria-current={card.id === cardId ? "page" : undefined}
                className={cn(
                  buttonVariants({ variant: "ghost" }),
                  card.id === cardId && "bg-accent text-accent-foreground",
                )}
              >
                {card.name}
              </Link>
            ))}
          </nav>
        )}
        <nav
          aria-label="Navegação de meses"
          className="bg-card flex w-fit max-w-full items-center gap-1 rounded-xl border p-1"
        >
          {previous && (
            <Link
              href={url(cardId!, previous)}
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
              href={url(cardId!, next)}
              aria-label="Próximo mês"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <ChevronRight />
            </Link>
          )}
        </nav>
        <section
          aria-label="Resumo da fatura"
          className="bg-card shadow-card grid gap-5 rounded-2xl border p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-muted-foreground text-sm">Total da fatura</p>
              <p aria-label="Total da fatura" className="font-display tabular text-3xl sm:text-4xl">
                {formatMoney(statement.total)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{status}</Badge>
              {partial && <Badge variant="outline">Parcialmente paga</Badge>}
            </div>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <p>
              Pago: <span className="tabular font-medium">{formatMoney(statement.paid)}</span>
            </p>
            <p>
              Restante:{" "}
              <span className="tabular font-medium">{formatMoney(statement.remaining)}</span>
            </p>
          </div>
          {statement.availableLimit && (
            <div className="grid gap-2">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span>
                  Limite usado: <span className="tabular">{formatMoney(money(used))}</span>
                </span>
                <span className="text-muted-foreground">
                  Limite disponível:{" "}
                  <span className="tabular">{formatMoney(statement.availableLimit)}</span>
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Limite usado"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(percent)}
                aria-valuetext={`${formatMoney(money(used))} de ${formatMoney(money(limit))}`}
                className="bg-muted h-2 overflow-hidden rounded-full"
              >
                <div className="bg-primary h-full rounded-full" style={{ width: `${percent}%` }} />
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <p>
              <span className="text-muted-foreground">Fechamento</span>
              <br />
              <time dateTime={statement.dates.closingDate} className="font-medium">
                {formatDate(statement.dates.closingDate)}
              </time>
            </p>
            <p>
              <span className="text-muted-foreground">Vencimento</span>
              <br />
              <time dateTime={statement.dates.dueDate} className="font-medium">
                {formatDate(statement.dates.dueDate)}
              </time>
            </p>
          </div>
          {statement.statementId && statement.remaining.amount > 0 && (
            <PayStatement
              id={statement.statementId}
              destination={{ id: statement.account.id, name: statement.account.name }}
              accounts={sources}
              amount={toInputText(statement.remaining.amount)}
              today={today}
            />
          )}
          {statement.dates.closingDate <= today && (
            <p className="text-muted-foreground text-sm">
              Esta fatura está fechada. Alterar seus lançamentos exige confirmação.
            </p>
          )}
        </section>
        <section>
          <h2 className="mb-3 text-lg font-medium">Lançamentos</h2>
          {statement.entries.length ? (
            <ul className="bg-card shadow-card divide-y rounded-2xl border">
              {statement.entries.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium wrap-break-word">{entry.description}</p>
                    <p className="text-muted-foreground text-xs">
                      {entry.categoryName ??
                        (entry.kind === "transfer_in" ? "Pagamento" : "Sem categoria")}{" "}
                      · <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                    </p>
                  </div>
                  <span
                    className={cn(
                      "tabular shrink-0 text-sm font-medium",
                      entry.kind === "refund" && "text-positive",
                    )}
                  >
                    {entry.kind === "refund" ? "−" : ""}
                    {formatMoney(money(entry.amount))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">Nenhum lançamento nesta fatura.</p>
          )}
        </section>
      </div>
    </>
  );
}
