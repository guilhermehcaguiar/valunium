import { expect, test } from "@playwright/test";

test("painel reflete conta e despesa recém-criadas", async ({ page }, testInfo) => {
  const suffix = `${testInfo.project.name} ${Date.now()}`;
  const account = `E2E Conta painel ${suffix}`;
  const expense = `E2E Despesa painel ${suffix}`;
  const month = testInfo.project.name === "mobile" ? "2040-06" : "2040-05";

  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const accountDialog = page.getByRole("dialog", { name: "Nova conta" });
  await accountDialog.getByLabel("Nome").fill(account);
  await accountDialog.getByLabel("Saldo inicial (R$)").fill("500");
  await accountDialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(accountDialog).toBeHidden();

  await page.goto(`/painel?mes=${month}`);
  const creation = page.getByRole("dialog", { name: "Novo lançamento" });
  await page.getByRole("link", { name: "Novo lançamento", exact: true }).click();
  await creation.getByLabel("Valor (R$)").fill("30,50");
  await creation.getByLabel("Descrição").fill(expense);
  await creation.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await creation.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: account, exact: true }).click();
  await creation.getByLabel("Data").fill(`${month}-15`);
  await creation.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(creation).toBeHidden();

  // Criar um lançamento leva para /lancamentos; o painel é conferido no mês do teste.
  // O saldo total soma todas as contas do usuário de teste (outros specs rodam em paralelo),
  // então aqui só conferimos que ele aparece; o cálculo é coberto por teste de domínio.
  await page.goto(`/painel?mes=${month}`);
  const summary = page.getByRole("region", { name: "Resumo do mês" });
  await expect(summary).toContainText("Saldo total");
  await expect(summary).toContainText("Despesas");
  await expect(summary).toContainText("R$ 30,50");
  await expect(summary).toContainText("Resultado");
});

test("painel ordena as categorias pelas despesas do mês", async ({ page }, testInfo) => {
  const suffix = `${testInfo.project.name} ${Date.now()}`;
  const account = `E2E Conta categorias ${suffix}`;
  const lowerExpense = `E2E Despesa menor ${suffix}`;
  const higherExpense = `E2E Despesa maior ${suffix}`;
  const month = testInfo.project.name === "mobile" ? "2040-08" : "2040-07";

  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const accountDialog = page.getByRole("dialog", { name: "Nova conta" });
  await accountDialog.getByLabel("Nome").fill(account);
  await accountDialog.getByLabel("Saldo inicial (R$)").fill("500");
  await accountDialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(accountDialog).toBeHidden();

  for (const expense of [
    { description: lowerExpense, category: "Alimentação", value: "20" },
    { description: higherExpense, category: "Moradia", value: "80" },
  ]) {
    await page.goto("/painel");
    await page.getByRole("link", { name: "Novo lançamento", exact: true }).click();
    const creation = page.getByRole("dialog", { name: "Novo lançamento" });
    await creation.getByLabel("Valor (R$)").fill(expense.value);
    await creation.getByLabel("Descrição").fill(expense.description);
    await creation.getByLabel("Categoria", { exact: true }).click();
    await page.getByRole("option", { name: expense.category, exact: true }).click();
    await creation.getByLabel("Conta", { exact: true }).click();
    await page.getByRole("option", { name: account, exact: true }).click();
    await creation.getByLabel("Data").fill(`${month}-15`);
    await creation.getByRole("button", { name: "Criar lançamento" }).click();
    await expect(creation).toBeHidden();
  }

  await page.goto(`/painel?mes=${month}`);
  const categoryBlock = page.getByRole("region", { name: "Gastos por categoria" });
  const rows = categoryBlock.locator("ul > li");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Moradia");
  await expect(rows.nth(0)).toContainText("R$ 80,00");
  await expect(rows.nth(1)).toContainText("Alimentação");
  await expect(rows.nth(1)).toContainText("R$ 20,00");

  await rows
    .nth(0)
    .getByRole("link", { name: /Moradia/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/lancamentos\\?mes=${month}&categoria=[^&]+`));
  await expect(page.getByRole("listitem").filter({ hasText: higherExpense })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: lowerExpense })).toHaveCount(0);
});
