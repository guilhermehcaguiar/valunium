import { Plus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell/app-shell";
import { Button } from "@/components/ui/button";
import { ACCOUNT_TYPE_LABEL } from "@/domain/accounts/account-types";
import { formatMoney, sum, toInputText } from "@/domain/money/money";
import { AccountActionsMenu } from "@/features/accounts/account-actions-menu";
import { AccountFormDialog } from "@/features/accounts/account-form-dialog";
import { AccountIcon } from "@/features/accounts/account-icon";
import { cn } from "@/lib/utils";
import { listAccounts } from "@/server/accounts";
import { requireUserId } from "@/server/auth";

export const metadata: Metadata = { title: "Contas" };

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
          {accounts.map((a) => (
            <li
              key={a.id}
              className="border-border bg-card shadow-card flex items-center gap-3 rounded-2xl border p-4"
            >
              <AccountIcon type={a.type} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{a.name}</p>
                <p className="text-muted-foreground text-xs">{ACCOUNT_TYPE_LABEL[a.type]}</p>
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
                  initialBalance: toInputText(a.initialBalance.amount),
                }}
                currentBalance={a.balance}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
