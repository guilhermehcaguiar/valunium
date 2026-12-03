import type { Currency, Money } from "@/domain/money/money";

type TransferInput = {
  source: { id: string; currency: Currency };
  destination: { id: string; currency: Currency };
  amount: Money;
  date: string;
  description: string;
};

export function createTransferEntries(input: TransferInput) {
  if (input.source.id === input.destination.id) {
    throw new RangeError("Origem e destino devem ser diferentes.");
  }
  if (
    input.source.currency !== input.destination.currency ||
    input.amount.currency !== input.source.currency
  ) {
    throw new TypeError("As contas devem usar a mesma moeda.");
  }
  if (!Number.isSafeInteger(input.amount.amount) || input.amount.amount <= 0) {
    throw new RangeError("O valor deve ser positivo.");
  }

  const common = {
    amount: input.amount,
    date: input.date,
    description: input.description,
    categoryId: null,
  };
  return [
    { ...common, accountId: input.source.id, kind: "transfer_out" as const },
    { ...common, accountId: input.destination.id, kind: "transfer_in" as const },
  ];
}
