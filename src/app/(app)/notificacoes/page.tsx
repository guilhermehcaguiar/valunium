import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell/app-shell";
import { markReadAction, setPreferenceAction } from "@/features/notifications/actions";
import { requireUserId } from "@/server/auth";
import {
  evaluateNotifications,
  listNotifications,
  listNotificationPreferences,
} from "@/server/notifications";
import { ensureRecurrenceHorizon } from "@/server/recurrences";
export default function Page() {
  return (
    <Suspense fallback={<p>Carregando…</p>}>
      <Content />
    </Suspense>
  );
}
async function Content() {
  const userId = await requireUserId();
  await connection();
  await ensureRecurrenceHorizon(userId);
  await evaluateNotifications(userId);
  const [items, preferences] = await Promise.all([
    listNotifications(userId),
    listNotificationPreferences(userId),
  ]);
  return (
    <>
      <PageHeader
        title="Notificações"
        actions={
          <form action={markReadAction}>
            <button className="rounded border px-3 py-2">Marcar todas como lidas</button>
          </form>
        }
      />
      <ul className="grid grid-cols-1 gap-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="bg-card flex flex-wrap items-center gap-3 rounded-2xl border p-5"
          >
            <Link className="flex-1 hover:underline" href={item.href}>
              {item.title}
            </Link>
            {!item.readAt && (
              <form action={markReadAction}>
                <input type="hidden" name="id" value={item.id} />
                <button className="rounded border px-3 py-1">Marcar como lida</button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {items.length === 0 && <p>Nenhuma notificação.</p>}
      <section className="bg-card mt-5 rounded-2xl border p-5">
        <h2 className="font-medium">Preferências de notificações</h2>
        {(
          [
            ["budget.threshold_reached", "Orçamentos"],
            ["statement.closing_soon", "Fechamento de fatura"],
            ["statement.due_soon", "Vencimento de fatura"],
            ["scheduled.overdue", "Previstos em atraso"],
          ] as const
        ).map(([type, label]) => {
          const enabled = preferences.find((item) => item.type === type)?.enabled !== 0;
          return (
            <form
              key={type}
              action={setPreferenceAction}
              className="mt-3 flex items-center justify-between gap-3"
            >
              <span>{label}</span>
              <input type="hidden" name="type" value={type} />
              <input type="hidden" name="enabled" value={String(!enabled)} />
              <button
                className="rounded border px-3 py-1"
                aria-label={`${enabled ? "Desativar" : "Ativar"} ${label}`}
              >
                {enabled ? "Ativada" : "Desativada"}
              </button>
            </form>
          );
        })}
      </section>
    </>
  );
}
