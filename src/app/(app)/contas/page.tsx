import { Plus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell/app-shell";
import { Button } from "@/components/ui/button";
import { ACCOUNT_TYPE_LABEL } from "@/domain/accounts/account-types";
import { formatMoney, sum } from "@/domain/money/money";
import { AccountActionsMenu } from "@/features/accounts/account-actions-menu";
import { AccountFormDialog } from "@/features/accounts/account-form-dialog";
import { AccountIcon } from "@/features/accounts/account-icon";
import { cn } from "@/lib/utils";
import { listAccounts } from "@/server/accounts";
import { requireUserId } from "@/server/auth";

export const metadata: Metadata = { title: "Contas" };

/** Valor para o campo de edição, sem o "R$": 1234,56 → "1.234,56". */
function toInput(amount: number) {
  return (amount / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
}

export default async function AccountsPage() {
  const userId = await requireUserId();
  const accounts = await listAccounts(userId);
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

      {accounts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-gold-soft text-gold">
            <Wallet />
          </span>
          <h2 className="font-medium">Nenhuma conta ainda</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Comece pela sua conta corrente ou carteira. Você pode informar o saldo de hoje como saldo
            inicial.
          </p>
          <AccountFormDialog trigger={newButton} />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((a) => (
            <li
              key={a.id}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-card"
            >
              <AccountIcon type={a.type} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{a.name}</p>
                <p className="text-xs text-muted-foreground">{ACCOUNT_TYPE_LABEL[a.type]}</p>
              </div>
              <p
                className={cn(
                  "tabular text-right font-medium",
                  a.balance.amount < 0 && "text-negative",
                )}
              >
                {formatMoney(a.balance)}
              </p>
              <AccountActionsMenu
                account={{
                  id: a.id,
                  name: a.name,
                  type: a.type,
                  initialBalance: toInput(a.initialBalance.amount),
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
