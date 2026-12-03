"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatMoney } from "@/domain/money/money";
import type { CategoryTreeItem } from "@/domain/categories/tree";
import type { TransactionRow } from "@/server/transactions";
import { getCardAccountIds, saveTransactionAction, type TransactionFormState } from "./actions";

export type AccountOption = { id: string; name: string };

export type TransactionOptions = {
  accounts: AccountOption[];
  allAccounts?: AccountOption[];
  categories: CategoryTreeItem[];
};

export const transactionKindLabels = {
  expense: "Despesa",
  income: "Receita",
  refund: "Estorno",
  transfer: "Transferência",
} as const;
type FormKind = keyof typeof transactionKindLabels;

export function TransactionForm({
  accounts,
  allAccounts,
  categories,
  today,
  transaction,
  onSaved,
  onCancel,
  statementPayment,
}: TransactionOptions & {
  today: string;
  statementPayment?: { id: string; destinationId: string; amount: string };
  transaction?: TransactionRow;
  onSaved: (month: string) => void;
  onCancel: () => void;
}) {
  const [installments, setInstallments] = useState("1");
  const [kind, setKind] = useState<FormKind>(
    statementPayment || transaction?.transferGroupId
      ? "transfer"
      : transaction?.kind === "refund"
        ? "refund"
        : transaction?.kind === "income"
          ? "income"
          : "expense",
  );
  const [cardIds, setCardIds] = useState<string[]>([]);
  const [accountId, setAccountId] = useState(
    transaction?.accountId ?? (accounts.length === 1 ? accounts[0].id : null),
  );
  useEffect(() => {
    getCardAccountIds().then(setCardIds);
  }, []);
  const isCard =
    !!accountId &&
    (cardIds.includes(accountId) ||
      (transaction?.kind === "refund" && transaction.accountId === accountId));
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? null);
  const [fields, setFields] = useState({
    amount:
      statementPayment?.amount ??
      (transaction ? formatMoney(transaction.amount).replace(/^R\$\s*/, "") : ""),
    description: statementPayment ? "Pagamento de fatura" : (transaction?.description ?? ""),
    date: transaction?.date ?? today,
    notes: transaction?.transferGroupId
      ? (transaction.transferNotes ?? "")
      : (transaction?.notes ?? ""),
  });
  const [state, action, pending] = useActionState(
    async (previous: TransactionFormState, form: FormData) => {
      const result = await saveTransactionAction(previous, form);
      if (result.ok && result.month) onSaved(result.month);
      return result;
    },
    { ok: false },
  );

  const accountItems = [...accounts].map(({ id: value, name: label }) => ({ value, label }));
  const transferAccountItems = [...(allAccounts ?? accounts)].map(({ id: value, name: label }) => ({
    value,
    label,
  }));
  if (transaction && !accountItems.some(({ value }) => value === transaction.accountId)) {
    accountItems.push({
      value: transaction.accountId,
      label: `${transaction.accountName} (arquivada)`,
    });
  }
  for (const [id, name] of [
    [transaction?.transferSourceId, transaction?.transferSourceName],
    [transaction?.transferDestinationId, transaction?.transferDestinationName],
  ] as const) {
    if (id && name && !transferAccountItems.some(({ value }) => value === id))
      transferAccountItems.push({ value: id, label: `${name} (arquivada)` });
  }
  const matching = categories.filter(
    (category) => category.kind === (kind === "income" ? "income" : "expense"),
  );
  const categoryItems = matching.flatMap((category) => [
    { value: category.id, label: category.name },
    ...category.children.map((child) => ({
      value: child.id,
      label: `${category.name} › ${child.name}`,
    })),
  ]);
  const archivedCategory =
    transaction?.kind === kind &&
    transaction.categoryId &&
    transaction.categoryName &&
    !categoryItems.some(({ value }) => value === transaction.categoryId)
      ? { value: transaction.categoryId, label: `${transaction.categoryName} (arquivada)` }
      : null;
  if (archivedCategory) categoryItems.push(archivedCategory);

  function changeField(field: keyof typeof fields, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
  }

  return (
    <form action={action} className="grid min-w-0 gap-4">
      {(statementPayment?.id || transaction?.transferStatementId) && (
        <input
          type="hidden"
          name="statementId"
          value={statementPayment?.id ?? transaction?.transferStatementId ?? ""}
        />
      )}
      {transaction && <input type="hidden" name="id" value={transaction.id} />}
      <fieldset
        disabled={!!statementPayment}
        className="bg-muted grid grid-cols-3 gap-1 rounded-xl p-1"
      >
        <legend className="sr-only">Tipo de lançamento</legend>
        {(["expense", "income", "transfer", ...(isCard ? ["refund" as const] : [])] as const).map(
          (value) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="kind"
                value={value}
                checked={kind === value}
                onChange={() => {
                  setKind(value);
                  setCategoryId(null);
                }}
                className="peer sr-only"
              />
              <span className="text-muted-foreground peer-checked:bg-background peer-checked:text-foreground peer-focus-visible:ring-ring block rounded-lg px-3 py-2 text-center peer-checked:shadow-sm peer-focus-visible:ring-2">
                {transactionKindLabels[value]}
              </span>
            </label>
          ),
        )}
      </fieldset>
      {statementPayment && <input type="hidden" name="kind" value="transfer" />}
      <Field>
        <FieldLabel htmlFor="transaction-amount">Valor (R$)</FieldLabel>
        <Input
          id="transaction-amount"
          name="amount"
          inputMode="decimal"
          placeholder="0,00"
          className="tabular font-display h-14 text-3xl md:text-3xl"
          required
          maxLength={32}
          value={fields.amount}
          onChange={(event) => changeField("amount", event.target.value)}
          aria-invalid={!!state.errors?.amount}
        />
        <FieldError>{state.errors?.amount}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor="transaction-description">Descrição</FieldLabel>
        <Input
          id="transaction-description"
          name="description"
          className="h-10"
          required
          maxLength={120}
          placeholder="Ex.: Compras do mês"
          value={fields.description}
          onChange={(event) => changeField("description", event.target.value)}
          aria-invalid={!!state.errors?.description}
        />
        <FieldError>{state.errors?.description}</FieldError>
      </Field>
      {kind !== "transfer" && (
        <Field>
          <FieldLabel htmlFor="transaction-category">Categoria</FieldLabel>
          <Select
            name="categoryId"
            value={categoryId}
            onValueChange={setCategoryId}
            items={categoryItems}
            required
          >
            <SelectTrigger
              id="transaction-category"
              className="min-h-10 w-full min-w-0 text-base sm:text-sm"
              aria-invalid={!!state.errors?.categoryId}
            >
              <SelectValue placeholder="Selecione a categoria" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {matching.map((category) => (
                <SelectGroup key={category.id}>
                  <SelectLabel>{category.name}</SelectLabel>
                  <SelectItem value={category.id}>{category.name}</SelectItem>
                  {category.children.map((child) => (
                    <SelectItem key={child.id} value={child.id} className="pl-4">
                      {child.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
              {archivedCategory && (
                <SelectItem value={archivedCategory.value}>{archivedCategory.label}</SelectItem>
              )}
            </SelectContent>
          </Select>
          <FieldError>{state.errors?.categoryId}</FieldError>
        </Field>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="transaction-account">
            {kind === "transfer" ? "Conta de origem" : "Conta"}
          </FieldLabel>
          <Select
            items={accountItems}
            required
            name="accountId"
            value={accountId}
            onValueChange={(value) => {
              setAccountId(value);
              if (kind === "refund" && (!value || !cardIds.includes(value))) setKind("expense");
            }}
          >
            <SelectTrigger
              id="transaction-account"
              className="min-h-10 w-full min-w-0 text-base sm:text-sm"
              aria-invalid={!!state.errors?.accountId}
            >
              <SelectValue placeholder="Selecione a conta" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {accountItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError>{state.errors?.accountId}</FieldError>
        </Field>
        {kind === "transfer" && (
          <Field>
            <FieldLabel htmlFor="transaction-destination">Conta de destino</FieldLabel>
            <Select
              name="destinationAccountId"
              readOnly={!!statementPayment}
              items={transferAccountItems}
              required
              defaultValue={
                statementPayment?.destinationId ??
                (transaction?.transferGroupId ? (transaction.transferDestinationId ?? null) : null)
              }
            >
              <SelectTrigger
                id="transaction-destination"
                className="min-h-10 w-full min-w-0 text-base sm:text-sm"
              >
                <SelectValue placeholder="Selecione a conta" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {transferAccountItems.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{state.errors?.destinationAccountId}</FieldError>
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="transaction-date">Data</FieldLabel>
          <Input
            id="transaction-date"
            name="date"
            type="date"
            required
            className="h-10 min-w-0"
            max="9999-12-31"
            value={fields.date}
            onChange={(event) => changeField("date", event.target.value)}
            aria-invalid={!!state.errors?.date}
          />
          <FieldError>{state.errors?.date}</FieldError>
        </Field>
      </div>
      {isCard && kind === "expense" && !transaction && (
        <Field>
          <FieldLabel htmlFor="installments">Parcelas</FieldLabel>
          <Input
            id="installments"
            name="installments"
            type="number"
            min={1}
            max={24}
            value={installments}
            onChange={(event) => setInstallments(event.target.value)}
          />
          <FieldError>{state.errors?.installments}</FieldError>
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="transaction-notes">
          Observação <span className="text-muted-foreground">(opcional)</span>
        </FieldLabel>
        <Textarea
          id="transaction-notes"
          name="notes"
          rows={2}
          maxLength={500}
          value={fields.notes}
          onChange={(event) => changeField("notes", event.target.value)}
          aria-invalid={!!state.errors?.notes}
        />
        <FieldError>{state.errors?.notes}</FieldError>
      </Field>
      {
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="confirmClosedStatement" /> Confirmo alterar uma fatura
          fechada
        </label>
      }
      {state.message && (
        <p role="alert" className="text-destructive text-sm">
          {state.message}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" size="lg" onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={
            pending ||
            !(kind === "transfer" ? transferAccountItems.length : accountItems.length) ||
            (kind !== "transfer" && !categoryItems.length)
          }
        >
          {pending ? "Salvando…" : transaction ? "Salvar alterações" : "Criar lançamento"}
        </Button>
      </div>
    </form>
  );
}
