import { connection } from "next/server";
import { frequencyLabel } from "@/domain/recurrences/recurrences";
import { PageHeader } from "@/components/app-shell/app-shell";
import { civilToday } from "@/domain/dates/dates";
import { formatMoney, money } from "@/domain/money/money";
import { RecurrenceForm, EndRecurrence } from "@/features/recurrences/recurrence-form";
import { requireUserId } from "@/server/auth";
import { listTransactionOptions } from "@/server/transaction-options";
import { listRecurrences } from "@/server/recurrences";

export default async function Page() {
  await connection();
  const userId = await requireUserId();
  const [rules, options] = await Promise.all([
    listRecurrences(userId),
    listTransactionOptions(userId),
  ]);
  const today = civilToday(new Date());
  return (
    <>
      <PageHeader title="Recorrências" description="Organize receitas e despesas que se repetem." />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,400px)]">
        <section>
          <h2 className="mb-3 text-lg font-medium">Suas recorrências</h2>
          {rules.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma recorrência cadastrada.</p>
          ) : (
            <ul className="bg-card divide-y rounded-2xl border">
              {rules.map((rule) => (
                <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-medium wrap-break-word">{rule.description}</p>
                    <p className="text-muted-foreground text-sm">
                      {formatMoney(money(rule.amount))} ·{" "}
                      {frequencyLabel(
                        rule.frequency as "weekly" | "monthly" | "yearly",
                        rule.interval,
                      )}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {rule.nextDate
                        ? `Próxima ocorrência: ${rule.nextDate.split("-").reverse().join("/")}`
                        : "Sem próxima ocorrência"}
                    </p>
                  </div>
                  {(!rule.endDate || rule.endDate > today) && <EndRecurrence id={rule.id} />}
                </li>
              ))}
            </ul>
          )}
        </section>
        <RecurrenceForm accounts={options.accounts} categories={options.categories} today={today} />
      </div>
    </>
  );
}
