import { Suspense } from "react";
import { Target } from "lucide-react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell/app-shell";
import { civilToday, formatDate, referenceMonth } from "@/domain/dates/dates";
import { monthlySavings } from "@/domain/goals/goals";
import { formatMoney, money } from "@/domain/money/money";
import { DeleteGoalButton, GoalMovementDialog, NewGoalDialog } from "@/features/goals/goal-dialogs";
import { requireUserId } from "@/server/auth";
import { listGoals } from "@/server/goals";
import Loading from "../loading";

export const metadata: Metadata = { title: "Metas" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const userId = await requireUserId();
  await connection();
  const today = civilToday(new Date());
  const month = referenceMonth(today);
  const goals = (await listGoals(userId)).sort((a, b) => a.deadline.localeCompare(b.deadline));

  return (
    <>
      <PageHeader
        title="Metas"
        description="Junte dinheiro para seus objetivos com um plano mensal."
        actions={<NewGoalDialog today={today} />}
      />
      {goals.length === 0 ? (
        <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed px-4 py-12 text-center">
          <Target aria-hidden="true" className="text-muted-foreground size-5" />
          <p className="font-medium">Nenhuma meta ainda.</p>
          <p className="text-muted-foreground max-w-sm text-sm">
            Crie uma meta com valor e prazo e veja quanto guardar por mês para chegar lá.
          </p>
        </div>
      ) : (
        <ul aria-label="Suas metas" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {goals.map((goal) => {
            const percentage = Math.max(
              0,
              Math.min(100, Math.floor((goal.saved / goal.target) * 100)),
            );
            const done = goal.saved >= goal.target;
            const perMonth = monthlySavings(
              goal.target,
              goal.saved,
              month,
              referenceMonth(goal.deadline),
            );
            return (
              <li key={goal.id} className="bg-card shadow-card rounded-2xl border p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-medium wrap-break-word">{goal.name}</h2>
                    <p className="text-muted-foreground text-sm">Até {formatDate(goal.deadline)}</p>
                  </div>
                  <DeleteGoalButton goalId={goal.id} goalName={goal.name} />
                </div>
                <p className="font-display tabular mt-4 text-3xl">
                  {formatMoney(money(goal.saved))}
                </p>
                <p className="text-muted-foreground tabular text-sm">
                  de {formatMoney(money(goal.target))} · {percentage}%
                </p>
                <div
                  role="progressbar"
                  aria-label={`Progresso de ${goal.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percentage}
                  className="bg-muted mt-3 h-2 overflow-hidden rounded-full"
                >
                  <div
                    className="bg-gold h-full rounded-full"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <p className="mt-4 text-sm">
                  {done ? (
                    <span className="text-positive">Meta alcançada.</span>
                  ) : (
                    <>
                      Guarde{" "}
                      <span className="tabular font-medium">{formatMoney(money(perMonth))}</span>{" "}
                      por mês para chegar no prazo.
                    </>
                  )}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                  <GoalMovementDialog goalId={goal.id} goalName={goal.name} kind="contribution" />
                  {goal.saved > 0 && (
                    <GoalMovementDialog goalId={goal.id} goalName={goal.name} kind="withdrawal" />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
