export const ACCOUNT_TYPES = [
  "checking",
  "savings",
  "wallet",
  "credit_card",
  "investment",
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  checking: "Conta corrente",
  savings: "Poupança",
  wallet: "Carteira",
  credit_card: "Cartão de crédito",
  investment: "Investimento",
};
