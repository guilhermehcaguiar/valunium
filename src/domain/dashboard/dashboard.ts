import { add, money, type Money } from "@/domain/money/money";
import type { AccountType } from "@/domain/accounts/account-types";

type BalanceAccount = { type: AccountType; balance: Money };

/** Saldo total das contas ativas, seguindo /contas e excluindo cartões. */
export function totalBalance(accounts: readonly BalanceAccount[]): Money {
  return accounts
    .filter((account) => account.type !== "credit_card")
    .reduce((total, account) => add(total, account.balance), money(0));
}

/** Saldo projetado das contas ativas, excluindo cartões. */
export function projectedTotalBalance(
  accounts: readonly { type: AccountType; projectedBalance: Money }[],
): Money {
  return accounts
    .filter((account) => account.type !== "credit_card")
    .reduce((total, account) => add(total, account.projectedBalance), money(0));
}
