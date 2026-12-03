import { CreditCard, Landmark, PiggyBank, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import type { AccountType } from "@/domain/accounts/account-types";

const ICONS: Record<AccountType, LucideIcon> = {
  checking: Landmark,
  savings: PiggyBank,
  wallet: Wallet,
  credit_card: CreditCard,
  investment: TrendingUp,
};

export function AccountIcon({ type }: { type: AccountType }) {
  const Icon = ICONS[type];
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-surface-2 text-muted-foreground">
      <Icon className="size-[18px]" strokeWidth={1.7} />
    </span>
  );
}
