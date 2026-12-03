import Link from "next/link";
import { connection } from "next/server";
import { z } from "zod";
import { PageHeader } from "@/components/app-shell/app-shell";
import { civilToday, isReferenceMonth, monthLabel, shiftMonth } from "@/domain/dates/dates";
import { formatMoney, money, toInputText } from "@/domain/money/money";
import { PayStatement } from "@/features/statements/pay-statement";
import { listAccounts } from "@/server/accounts";
import { requireUserId } from "@/server/auth";
import { getStatement } from "@/server/statements";

export default async function StatementsPage({
  searchParams,
}: {
  searchParams: Promise<{ conta?: string | string[]; mes?: string | string[] }>;
}) {
  const userId = await requireUserId();
  const params = await searchParams;
  await connection();
  const today = civilToday(new Date());
  const requestedMonth =
    typeof params.mes === "string" && isReferenceMonth(params.mes) ? params.mes : null;
  const statement =
    typeof params.conta === "string" && z.uuid().safeParse(params.conta).success
      ? await getStatement(userId, params.conta, requestedMonth, today)
      : null;
  if (!statement)
    return (
      <>
        <PageHeader title="Faturas" description="Cartão não encontrado ou sem configuração." />
      </>
    );
  const sources = (await listAccounts(userId))
    .filter((account) => account.type !== "credit_card")
    .map(({ id, name }) => ({ id, name }));
  const month = requestedMonth ?? statement.dates.closingDate.slice(0, 7);
  const url = (m: string) => `/faturas?conta=${statement.account.id}&mes=${m}`;
  const previous = shiftMonth(month, -1),
    next = shiftMonth(month, 1);
  return (
    <>
      <PageHeader title="Faturas" description={statement.account.name} />
      <div className="border-border bg-card space-y-5 rounded-2xl border p-6">
        <nav className="flex items-center justify-between gap-4" aria-label="Navegação de meses">
          {previous && <Link href={url(previous)}>Mês anterior</Link>}
          <h2 className="font-medium first-letter:uppercase">{monthLabel(month)}</h2>
          {next && <Link href={url(next)}>Próximo mês</Link>}
        </nav>
        <p aria-label="Total da fatura" className="font-display tabular text-3xl">
          {formatMoney(statement.total)}
        </p>
        <p>
          Pago: <span className="tabular">{formatMoney(statement.paid)}</span> · Restante:{" "}
          <span className="tabular">{formatMoney(statement.remaining)}</span>
        </p>
        {statement.statementId && statement.remaining.amount > 0 && (
          <PayStatement
            id={statement.statementId}
            destination={{ id: statement.account.id, name: statement.account.name }}
            accounts={sources}
            amount={toInputText(statement.remaining.amount)}
            today={today}
          />
        )}
        {statement.availableLimit && (
          <p>
            Limite disponível:{" "}
            <span className="tabular">{formatMoney(statement.availableLimit)}</span>
          </p>
        )}
        <p>
          Fechamento: {statement.dates.closingDate.split("-").reverse().join("/")} · Vencimento:{" "}
          {statement.dates.dueDate.split("-").reverse().join("/")}
        </p>
        <p>
          {
            {
              open: "Aberta",
              closed: "Fechada",
              paid: "Paga",
            }[statement.status]
          }
        </p>
        {statement.paid.amount > 0 && statement.paid.amount < statement.total.amount && (
          <p>Parcialmente paga</p>
        )}
        {statement.dates.closingDate <= today && (
          <p className="text-muted-foreground text-sm">
            Esta fatura está fechada. Alterar seus lançamentos exige confirmação.
          </p>
        )}
        <ul className="divide-border divide-y">
          {statement.entries.map((entry) => (
            <li key={entry.id} className="flex justify-between gap-3 py-3">
              <span>{entry.description}</span>
              <span className="tabular">
                {formatMoney(money(entry.kind === "refund" ? -entry.amount : entry.amount))}
              </span>
            </li>
          ))}
        </ul>
        {!statement.entries.length && (
          <p className="text-muted-foreground">Nenhum lançamento nesta fatura.</p>
        )}
      </div>
    </>
  );
}
