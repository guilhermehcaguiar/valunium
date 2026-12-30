import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { assertDevelopmentDatabaseFromEnvFiles } from "@/server/db/dev-guard";
import { adminDb as db } from "@/server/db";
import { accounts, categories, statements, transactions } from "@/server/db/schema";
import { createAccount } from "@/server/accounts";
import { createTransaction, updateTransaction } from "@/server/transactions";
import { getStatement } from "@/server/statements";

const suffix = randomUUID();
const userA = `test_int_${suffix}_a`,
  userB = `test_int_${suffix}_b`;
beforeAll(() => assertDevelopmentDatabaseFromEnvFiles());
afterAll(async () => {
  await db.delete(transactions).where(eq(transactions.userId, userA));
  await db.delete(statements).where(eq(statements.userId, userA));
  await db.delete(categories).where(eq(categories.userId, userA));
  await db.delete(accounts).where(eq(accounts.userId, userA));
  await db.delete(transactions).where(eq(transactions.userId, userB));
  await db.delete(statements).where(eq(statements.userId, userB));
  await db.delete(accounts).where(eq(accounts.userId, userB));
});
it("atribui compras a faturas distintas e impede leitura por outro usuário", async () => {
  const account = await createAccount(userA, {
    name: "E2E cartão",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "E2E categoria", kind: "expense" })
    .returning();
  for (const date of ["2041-01-05", "2041-01-12"]) {
    expect(
      await createTransaction(userA, {
        accountId: account.id,
        categoryId: category.id,
        kind: "expense",
        date,
        amount: 1500,
        description: date,
        notes: null,
      }),
    ).toEqual({ ok: true });
  }
  const january = await getStatement(userA, account.id, "2041-01", "2040-01-01");
  const february = await getStatement(userA, account.id, "2041-02", "2040-01-01");
  expect(january?.entries.map((entry) => entry.date)).toEqual(["2041-01-05"]);
  expect(february?.entries.map((entry) => entry.date)).toEqual(["2041-01-12"]);
  expect(await getStatement(userB, account.id, "2041-01", "2040-01-01")).toBeNull();
  const entry = january!.entries[0];
  expect(
    await updateTransaction(userA, entry.id, {
      accountId: account.id,
      categoryId: category.id,
      kind: "expense",
      date: "2041-01-15",
      amount: 1500,
      description: entry.description,
      notes: null,
    }),
  ).toEqual({ ok: true });
  expect((await getStatement(userA, account.id, "2041-01", "2040-01-01"))?.entries).toHaveLength(0);
  expect((await getStatement(userA, account.id, "2041-02", "2040-01-01"))?.entries).toHaveLength(2);
});

it("atualiza datas apenas de fatura aberta e não inclui receitas", async () => {
  const account = await createAccount(userA, {
    name: "Cartão datas",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [expense, income] = await db
    .insert(categories)
    .values([
      { userId: userA, name: "Despesa datas", kind: "expense" },
      { userId: userA, name: "Receita datas", kind: "income" },
    ])
    .returning();
  const entry = {
    accountId: account.id,
    categoryId: expense.id,
    kind: "expense" as const,
    date: "2042-01-05",
    amount: 1000,
    description: "Compra",
    notes: null,
  };
  await createTransaction(userA, entry);
  const { updateAccount } = await import("@/server/accounts");
  await updateAccount(userA, account.id, {
    name: "Cartão datas",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 12,
    dueDay: 20,
  });
  await createTransaction(userA, entry);
  await createTransaction(userA, { ...entry, categoryId: income.id, kind: "income" });
  const result = await getStatement(userA, account.id, "2042-01", "2041-01-01");
  expect(result?.dates.closingDate).toBe("2042-01-12");
  expect(result?.dates.dueDate).toBe("2042-01-20");
  expect(result?.entries).toHaveLength(2);
});

it("vincula despesas antigas quando o cartão recebe configuração", async () => {
  const [account] = await db
    .insert(accounts)
    .values({ userId: userA, name: "Cartão antigo", type: "credit_card", initialBalance: 0 })
    .returning();
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Despesa antiga", kind: "expense" })
    .returning();
  await createTransaction(userA, {
    accountId: account.id,
    categoryId: category.id,
    kind: "expense",
    date: "2042-03-12",
    amount: 1000,
    description: "Antiga",
    notes: null,
  });
  const { updateAccount } = await import("@/server/accounts");
  await updateAccount(userA, account.id, {
    name: "Cartão antigo",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const result = await getStatement(userA, account.id, "2042-04", "2041-01-01");
  expect(result?.entries[0]?.referenceMonth).toBe("2042-03");
});

it("recusa mudança de tipo quando existem faturas", async () => {
  const account = await createAccount(userA, {
    name: "Cartão protegido",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  await db.insert(statements).values({
    userId: userA,
    accountId: account.id,
    referenceMonth: "2042-01",
    closingDate: "2042-01-10",
    dueDate: "2042-01-17",
  });
  const { updateAccount } = await import("@/server/accounts");
  expect(
    await updateAccount(userA, account.id, {
      name: "Cartão protegido",
      type: "checking",
      initialBalance: 0,
    }),
  ).toBe(false);
});

it("cria parcelas atômicas e aplica estorno à fatura, isolando usuários", async () => {
  const account = await createAccount(userA, {
    name: "Cartão parcelas",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Parcelas", kind: "expense" })
    .returning();
  const input = {
    accountId: account.id,
    categoryId: category.id,
    kind: "expense" as const,
    date: "2041-03-05",
    amount: 10000,
    description: "Compra",
    notes: null,
    installments: 3,
  };
  expect(await createTransaction(userB, input)).toMatchObject({ ok: false });
  expect(await createTransaction(userA, input)).toEqual({ ok: true });
  for (const [month, total, description] of [
    ["2041-03", 3334, "Compra (1/3)"],
    ["2041-04", 3333, "Compra (2/3)"],
    ["2041-05", 3333, "Compra (3/3)"],
  ] as const) {
    const result = await getStatement(userA, account.id, month, "2040-01-01");
    expect(result?.total.amount).toBe(total);
    expect(result?.entries[0]?.description).toBe(description);
    expect(await updateTransaction(userA, result!.entries[0].id, input)).toMatchObject({
      ok: false,
    });
  }
  expect(
    await createTransaction(userA, { ...input, kind: "refund", installments: 1, amount: 2000 }),
  ).toEqual({ ok: true });
  expect((await getStatement(userA, account.id, "2041-03", "2040-01-01"))?.total.amount).toBe(1334);
});

it("preserva datas de fatura fechada e escolhe o ciclo atual sem mês", async () => {
  const account = await createAccount(userA, {
    name: "Cartão fechado",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Fechado", kind: "expense" })
    .returning();
  const input = {
    accountId: account.id,
    categoryId: category.id,
    kind: "expense" as const,
    date: "2020-01-05",
    amount: 1000,
    description: "Histórica",
    notes: null,
    confirmClosedStatement: true,
  };
  await createTransaction(userA, input);
  const { updateAccount } = await import("@/server/accounts");
  await updateAccount(userA, account.id, {
    name: "Cartão fechado",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 12,
    dueDay: 20,
  });
  await createTransaction(userA, input);
  expect((await getStatement(userA, account.id, "2020-01", "2021-01-01"))?.dates.closingDate).toBe(
    "2020-01-10",
  );
  expect((await getStatement(userA, account.id, null, "2041-03-12"))?.dates.closingDate).toBe(
    "2041-04-12",
  );
});

it("configuração de cartão antigo e edição concorrente mantêm o lançamento consistente", async () => {
  const [account] = await db
    .insert(accounts)
    .values({ userId: userA, name: "Cartão concorrente", type: "credit_card", initialBalance: 0 })
    .returning();
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Concorrência", kind: "expense" })
    .returning();
  const input = {
    accountId: account.id,
    categoryId: category.id,
    kind: "expense" as const,
    date: "2043-01-05",
    amount: 1000,
    description: "Concorrente",
    notes: null,
  };
  await createTransaction(userA, input);
  const [entry] = await db
    .select()
    .from(transactions)
    .where(eq(transactions.description, input.description));
  const { updateAccount } = await import("@/server/accounts");
  const [configured, edited] = await Promise.all([
    updateAccount(userA, account.id, {
      name: account.name,
      type: "credit_card",
      initialBalance: 0,
      creditLimit: 100000,
      closingDay: 10,
      dueDay: 17,
    }),
    updateTransaction(userA, entry.id, { ...input, amount: 1200 }),
  ]);
  expect(configured).toBe(true);
  expect(edited).toEqual({ ok: true });
  const result = await getStatement(userA, account.id, "2043-01", "2042-01-01");
  expect(result?.total.amount).toBe(1200);
  expect(result?.entries).toHaveLength(1);
});

it("reverte parcelas e faturas quando a última data de vencimento é inválida", async () => {
  const account = await createAccount(userA, {
    name: "Cartão rollback",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 1,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Rollback", kind: "expense" })
    .returning();
  await expect(
    createTransaction(userA, {
      accountId: account.id,
      categoryId: category.id,
      kind: "expense",
      date: "9999-10-01",
      amount: 3000,
      description: "Rollback",
      notes: null,
      installments: 3,
    }),
  ).rejects.toThrow();
  expect(
    await db.select().from(transactions).where(eq(transactions.accountId, account.id)),
  ).toHaveLength(0);
  expect(
    await db.select().from(statements).where(eq(statements.accountId, account.id)),
  ).toHaveLength(0);
});

it("recusa pagar fatura pertencente a outro usuário", async () => {
  const card = await createAccount(userA, {
    name: "Cartão privado",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [statement] = await db
    .insert(statements)
    .values({
      userId: userA,
      accountId: card.id,
      referenceMonth: "2044-01",
      closingDate: "2044-01-10",
      dueDate: "2044-01-17",
    })
    .returning();
  const source = await createAccount(userB, {
    name: "Origem",
    type: "checking",
    initialBalance: 10000,
  });
  const otherCard = await createAccount(userB, {
    name: "Outro cartão",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const { createTransfer } = await import("@/server/transactions");
  expect(
    await createTransfer(userB, {
      sourceAccountId: source.id,
      destinationAccountId: otherCard.id,
      statementId: statement.id,
      date: "2044-01-12",
      amount: 1000,
      description: "Pagamento",
      notes: null,
    }),
  ).toMatchObject({ ok: false });
  expect(
    await db.select().from(transactions).where(eq(transactions.statementId, statement.id)),
  ).toHaveLength(0);
});

it("protege faturas afetadas por compras, parcelas, estornos e mudanças de data", async () => {
  const card = await createAccount(userA, {
    name: "Proteção",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Proteção", kind: "expense" })
    .returning();
  const input = {
    accountId: card.id,
    categoryId: category.id,
    kind: "expense" as const,
    date: "2020-01-05",
    amount: 3000,
    description: "Protegida",
    notes: null,
  };
  expect(await createTransaction(userA, input)).toMatchObject({ ok: false });
  expect(await createTransaction(userA, { ...input, installments: 3 })).toMatchObject({
    ok: false,
  });
  expect(await createTransaction(userA, { ...input, kind: "refund" })).toMatchObject({ ok: false });
  expect(
    await db.select().from(transactions).where(eq(transactions.accountId, card.id)),
  ).toHaveLength(0);
  expect(await createTransaction(userA, { ...input, confirmClosedStatement: true })).toEqual({
    ok: true,
  });
  const [entry] = await db.select().from(transactions).where(eq(transactions.accountId, card.id));
  expect(await updateTransaction(userA, entry.id, { ...input, date: "2045-01-05" })).toMatchObject({
    ok: false,
  });
  expect(
    await updateTransaction(userB, entry.id, { ...input, confirmClosedStatement: true }),
  ).toMatchObject({ ok: false });
  expect(
    await updateTransaction(userA, entry.id, {
      ...input,
      date: "2045-01-05",
      confirmClosedStatement: true,
    }),
  ).toEqual({ ok: true });
  expect(await updateTransaction(userA, entry.id, input)).toMatchObject({ ok: false });
  const { deleteTransaction } = await import("@/server/transactions");
  expect(
    await updateTransaction(userA, entry.id, { ...input, confirmClosedStatement: true }),
  ).toEqual({ ok: true });
  expect(await deleteTransaction(userA, entry.id)).toBe(false);
  expect(await deleteTransaction(userA, entry.id, true)).toBe(true);
});

it("serializa pagamentos e aceita cartão arquivado sem aceitar nova compra", async () => {
  const card = await createAccount(userA, {
    name: "Cartão arquivado",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const source = await createAccount(userA, {
    name: "Origem pagamento",
    type: "checking",
    initialBalance: 10000,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Pagamento", kind: "expense" })
    .returning();
  const purchase = {
    accountId: card.id,
    categoryId: category.id,
    kind: "expense" as const,
    date: "2045-01-05",
    amount: 1000,
    description: "Compra",
    notes: null,
  };
  expect(await createTransaction(userA, purchase)).toEqual({ ok: true });
  const statement = (await getStatement(userA, card.id, "2045-01", "2044-01-01"))!;
  await db.update(accounts).set({ archivedAt: new Date() }).where(eq(accounts.id, card.id));
  expect(await createTransaction(userA, purchase)).toMatchObject({ ok: false });
  const { createTransfer } = await import("@/server/transactions");
  const payment = {
    sourceAccountId: source.id,
    destinationAccountId: card.id,
    statementId: statement.statementId!,
    date: "2045-01-12",
    amount: 600,
    description: "Pagamento",
    notes: null,
  };
  const results = await Promise.all([
    createTransfer(userA, payment),
    createTransfer(userA, payment),
  ]);
  expect(results.filter((result) => result.ok)).toHaveLength(1);
  expect((await getStatement(userA, card.id, "2045-01", "2045-01-12"))?.paid.amount).toBe(600);
});

it("aplica escopo às parcelas e protege as faturas fechadas", async () => {
  const card = await createAccount(userA, {
    name: "Parcelas protegidas",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Série protegida", kind: "expense" })
    .returning();
  expect(
    await createTransaction(userA, {
      accountId: card.id,
      categoryId: category.id,
      kind: "expense",
      date: "2020-01-05",
      amount: 3000,
      description: "Parcelada protegida",
      notes: null,
      installments: 3,
      confirmClosedStatement: true,
    }),
  ).toEqual({ ok: true });
  const entries = await db.select().from(transactions).where(eq(transactions.accountId, card.id));
  const target = entries.find((entry) => entry.seriesIndex === 2)!;
  const { changeRecurrenceSeries } = await import("@/server/series");
  expect(
    await changeRecurrenceSeries(userB, target.id, "all", true, { operation: "delete" }, true),
  ).toBe(false);
  expect(
    await changeRecurrenceSeries(userA, target.id, "this_and_following", false, {
      operation: "delete",
    }),
  ).toBe(false);
  expect(
    await changeRecurrenceSeries(
      userA,
      target.id,
      "this_and_following",
      true,
      { operation: "delete" },
      true,
    ),
  ).toBe(true);
  const remaining = await db.select().from(transactions).where(eq(transactions.accountId, card.id));
  expect(remaining.map((entry) => entry.seriesIndex)).toEqual([1]);
});

it("preserva fatura ao editar e exige confirmação para criar e corrigir pagamento", async () => {
  const card = await createAccount(userA, {
    name: "Preservação",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const source = await createAccount(userA, {
    name: "Origem preservação",
    type: "checking",
    initialBalance: 10000,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Preservação", kind: "expense" })
    .returning();
  const purchase = {
    accountId: card.id,
    categoryId: category.id,
    kind: "expense" as const,
    date: "2020-01-08",
    amount: 10000,
    description: "Compra",
    notes: null,
    confirmClosedStatement: true,
  };
  expect(await createTransaction(userA, purchase)).toEqual({ ok: true });
  const statement = (await getStatement(userA, card.id, "2020-01", "2021-01-01"))!;
  const { createTransfer, updateTransfer } = await import("@/server/transactions");
  const payment = {
    sourceAccountId: source.id,
    destinationAccountId: card.id,
    statementId: statement.statementId!,
    date: "2020-01-20",
    amount: 4000,
    description: "Pagamento",
    notes: null,
  };
  expect(await createTransfer(userA, payment)).toMatchObject({ ok: false });
  expect(await createTransfer(userA, { ...payment, confirmClosedStatement: true })).toEqual({
    ok: true,
  });
  const [out] = await db.select().from(transactions).where(eq(transactions.accountId, source.id));
  expect(await updateTransfer(userA, out.id, { ...payment, amount: 6000 })).toMatchObject({
    ok: false,
  });
  expect(
    await updateTransfer(userA, out.id, { ...payment, amount: 6000, confirmClosedStatement: true }),
  ).toEqual({ ok: true });
  const pair = await db
    .select()
    .from(transactions)
    .where(eq(transactions.transferGroupId, out.transferGroupId!));
  expect(pair.map((entry) => entry.amount)).toEqual([6000, 6000]);
  await db.update(accounts).set({ closingDay: 5 }).where(eq(accounts.id, card.id));
  expect(
    await updateTransaction(userA, statement.entries[0].id, {
      ...purchase,
      description: "Alterada",
    }),
  ).toEqual({ ok: true });
  const updated = (await getStatement(userA, card.id, "2020-01", "2021-01-01"))!;
  expect(updated.total.amount).toBe(10000);
  expect(updated.paid.amount).toBe(6000);
  expect(updated.entries.find((entry) => entry.kind === "expense")?.referenceMonth).toBe("2020-01");
  expect((await getStatement(userA, card.id, "2020-02", "2021-01-01"))?.entries).toHaveLength(0);
});

it("valida a data efetiva de fechamento antes de atualizar uma fatura aberta", async () => {
  const card = await createAccount(userA, {
    name: "Data efetiva",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Data efetiva", kind: "expense" })
    .returning();
  const [statement] = await db
    .insert(statements)
    .values({
      userId: userA,
      accountId: card.id,
      referenceMonth: "2020-01",
      closingDate: "9999-01-20",
      dueDate: "9999-01-27",
    })
    .returning();
  const input = {
    accountId: card.id,
    categoryId: category.id,
    kind: "expense" as const,
    date: "2020-01-05",
    amount: 1000,
    description: "Data efetiva",
    notes: null,
  };
  expect(await createTransaction(userA, input)).toMatchObject({ ok: false });
  expect(
    (await db.select().from(statements).where(eq(statements.id, statement.id)))[0].closingDate,
  ).toBe("9999-01-20");
  expect(await createTransaction(userA, { ...input, confirmClosedStatement: true })).toEqual({
    ok: true,
  });
  expect(
    (await db.select().from(statements).where(eq(statements.id, statement.id)))[0].closingDate,
  ).toBe("2020-01-10");
});

it("serializa edições em sentidos opostos entre faturas", async () => {
  const card = await createAccount(userA, {
    name: "Faturas concorrentes",
    type: "credit_card",
    initialBalance: 0,
    creditLimit: 100000,
    closingDay: 10,
    dueDay: 17,
  });
  const [category] = await db
    .insert(categories)
    .values({ userId: userA, name: "Faturas concorrentes", kind: "expense" })
    .returning();
  const input = {
    accountId: card.id,
    categoryId: category.id,
    kind: "expense" as const,
    date: "2045-01-05",
    amount: 1000,
    description: "Concorrente",
    notes: null,
  };
  await createTransaction(userA, input);
  await createTransaction(userA, { ...input, date: "2045-02-05" });
  const entries = await db.select().from(transactions).where(eq(transactions.accountId, card.id));
  const january = entries.find((entry) => entry.date === "2045-01-05")!;
  const february = entries.find((entry) => entry.date === "2045-02-05")!;
  const result = await Promise.all([
    updateTransaction(userA, january.id, { ...input, date: "2045-02-05" }),
    updateTransaction(userA, february.id, input),
  ]);
  expect(result).toEqual([{ ok: true }, { ok: true }]);
  expect(
    (await getStatement(userA, card.id, "2045-01", "2044-01-01"))?.entries.map((entry) => entry.id),
  ).toEqual([february.id]);
  expect(
    (await getStatement(userA, card.id, "2045-02", "2044-01-01"))?.entries.map((entry) => entry.id),
  ).toEqual([january.id]);
});
