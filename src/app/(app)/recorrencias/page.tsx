import { connection } from "next/server";
import { frequencyLabel } from "@/domain/recurrences/recurrences";
import { PageHeader } from "@/components/app-shell/app-shell";
import { civilToday, formatDate } from "@/domain/dates/dates";
import { formatMoney, money } from "@/domain/money/money";
import { CategoryIcon } from "@/features/categories/category-icon";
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
            <ul className="bg-card shadow-card divide-y rounded-2xl border">
              {rules.map((rule) => (
                <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <CategoryIcon icon={rule.categoryIcon} color={rule.categoryColor} />
                    <div className="min-w-0">
                      <p className="font-medium wrap-break-word">{rule.description}</p>
                      <p className="text-muted-foreground text-sm">
                        {rule.kind === "income" ? "Receita" : "Despesa"} · {rule.categoryName} ·{" "}
                        {frequencyLabel(
                          rule.frequency as "weekly" | "monthly" | "yearly",
                          rule.interval,
                        )}
                      </p>
                      <p className="text-muted-foreground text-sm">
                        {rule.nextDate
                          ? `Próxima ocorrência: ${formatDate(rule.nextDate)}`
                          : "Sem próxima ocorrência"}
                      </p>
                      <p
                        className={`tabular text-sm font-medium ${rule.kind === "income" ? "text-positive" : "text-negative"}`}
                      >
                        {rule.kind === "income" ? "+" : "−"}
                        {formatMoney(money(rule.amount))}
                      </p>
                    </div>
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
