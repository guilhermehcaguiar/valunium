import { ChevronLeft, ChevronRight, Plus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell/app-shell";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { availableLimit } from "@/domain/cards/cards";
import { money } from "@/domain/money/money";
import { ACCOUNT_TYPE_LABEL } from "@/domain/accounts/account-types";
import { formatMoney, sum, toInputText } from "@/domain/money/money";
import { AccountActionsMenu } from "@/features/accounts/account-actions-menu";
import { AccountFormDialog } from "@/features/accounts/account-form-dialog";
import { AccountIcon } from "@/features/accounts/account-icon";
import { cn } from "@/lib/utils";
import { listAccounts, listArchivedAccounts } from "@/server/accounts";
import { UnarchiveAccountButton } from "@/features/accounts/unarchive-account-button";
import { requireUserId } from "@/server/auth";
import {
  civilToday,
  referenceMonth,
  isReferenceMonth,
  monthLabel,
  shiftMonth,
} from "@/domain/dates/dates";
import { connection } from "next/server";
import { ensureRecurrenceHorizon } from "@/server/recurrences";

export const metadata: Metadata = { title: "Contas" };

export default async function AccountsPage({ searchParams }: PageProps<"/contas">) {
  // connection() antes de qualquer `new Date()` (inclusive o da extensão do horizonte).
  await connection();
  const userId = await requireUserId();
  await ensureRecurrenceHorizon(userId);
  const params = await searchParams;
  const month =
    typeof params.mes === "string" && isReferenceMonth(params.mes)
      ? params.mes
      : referenceMonth(civilToday(new Date()));
  const [accounts, archivedAccounts] = await Promise.all([
    listAccounts(userId, month),
    listArchivedAccounts(userId),
  ]);
  const total = sum(accounts.filter((a) => a.type !== "credit_card").map((a) => a.balance));

  const newButton = (
    <Button size="lg" className="h-10 px-4">
      <Plus /> Nova conta
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Contas"
        description={
          accounts.length ? (
            <>
              Saldo total <span className="tabular text-foreground">{formatMoney(total)}</span>
            </>
          ) : (
            "Cadastre onde seu dinheiro está."
          )
        }
        actions={<AccountFormDialog trigger={newButton} />}
      />

      <nav
        aria-label="Selecionar mês"
        className="bg-card mb-5 flex w-fit items-center gap-1 rounded-xl border p-1"
      >
        {shiftMonth(month, -1) && (
          <Link
            href={`/contas?mes=${shiftMonth(month, -1)}`}
            aria-label="Mês anterior"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <ChevronLeft />
          </Link>
        )}
        <span className="px-2 text-sm first-letter:uppercase">{monthLabel(month)}</span>
        {shiftMonth(month, 1) && (
          <Link
            href={`/contas?mes=${shiftMonth(month, 1)}`}
            aria-label="Próximo mês"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <ChevronRight />
          </Link>
        )}
      </nav>
      {accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-16 text-center">
          <span className="bg-gold-soft text-gold grid size-12 place-items-center rounded-2xl">
            <Wallet />
          </span>
          <h2 className="font-medium">Nenhuma conta ainda</h2>
          <p className="text-muted-foreground max-w-sm text-sm">
            Comece pela sua conta corrente ou carteira. Você pode informar o saldo de hoje como
            saldo inicial.
          </p>
          <AccountFormDialog trigger={newButton} />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((a) => {
            const projection = a.projectedBalance ?? a.balance;
            return (
              <li
                key={a.id}
                className="border-border bg-card shadow-card flex items-center gap-3 rounded-2xl border p-4"
              >
                <AccountIcon type={a.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.name}</p>
                  <p className="text-muted-foreground text-xs">{ACCOUNT_TYPE_LABEL[a.type]}</p>
                </div>
                <div>
                  <p
                    className={cn(
                      "tabular text-right font-medium",
                      a.balance.amount < 0 && "text-negative",
                    )}
                  >
                    {formatMoney(a.balance)}
                  </p>
                  {a.type === "credit_card" && a.creditLimit != null && (
                    <p className="text-muted-foreground text-right text-xs">
                      Limite disponível
                      <br />
                      <span className="tabular">
                        {formatMoney(
                          availableLimit(money(a.creditLimit, a.balance.currency), a.balance),
                        )}
                      </span>
                    </p>
                  )}
                  {a.type !== "credit_card" && (
                    <p className="text-muted-foreground text-right text-xs">
                      Previsto no fim de {monthLabel(month)}
                      <br />
                      <span className="tabular">{formatMoney(projection)}</span>
                    </p>
                  )}
                </div>
                <AccountActionsMenu
                  account={{
                    id: a.id,
                    name: a.name,
                    type: a.type,
                    initialBalance: toInputText(a.initialBalance.amount),
                    creditLimit: a.creditLimit == null ? "" : toInputText(a.creditLimit),
                    closingDay: a.closingDay,
                    dueDay: a.dueDay,
                  }}
                  currentBalance={a.balance}
                />
              </li>
            );
          })}
        </ul>
      )}
      <details className="border-border bg-card mt-6 rounded-2xl border p-4">
        <summary className="cursor-pointer font-medium">
          Contas arquivadas ({archivedAccounts.length})
        </summary>
        {archivedAccounts.length === 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">Nenhuma conta arquivada.</p>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {archivedAccounts.map((account) => (
              <li
                key={account.id}
                className="border-border flex items-center gap-3 rounded-xl border p-3"
              >
                <AccountIcon type={account.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{account.name}</p>
                  <p className="text-muted-foreground text-xs">
                    {ACCOUNT_TYPE_LABEL[account.type]}
                  </p>
                </div>
                <UnarchiveAccountButton id={account.id} />
              </li>
            ))}
          </ul>
        )}
      </details>
    </>
  );
}
