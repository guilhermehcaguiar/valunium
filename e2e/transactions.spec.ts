import { expect, test } from "@playwright/test";

test("registra, filtra, edita e exclui lançamentos com saldo derivado", async ({
  page,
}, testInfo) => {
  const account = `Conta E2E lançamentos ${testInfo.project.name} ${Date.now()}`;
  const month = testInfo.project.name === "mobile" ? "2040-02" : "2040-01";
  const expense = "Compras E2E";
  const income = "Salário E2E";

  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const accountDialog = page.getByRole("dialog", { name: "Nova conta" });
  await accountDialog.getByLabel("Nome").fill(account);
  await accountDialog.getByLabel("Saldo inicial (R$)").fill("100");
  await accountDialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(accountDialog).toBeHidden();
  const card = page.getByRole("listitem").filter({ hasText: account });
  await expect(card).toContainText("R$ 100,00");

  await page.goto("/painel");
  await page
    .getByRole("link", { name: "Novo lançamento", exact: true })
    .filter({ visible: true })
    .click();
  const creation = page.getByRole("dialog", { name: "Novo lançamento" });
  await expect(creation.getByLabel("Data")).toHaveValue(/\d{4}-\d{2}-\d{2}/);
  await creation.getByLabel("Valor (R$)").fill("30,50");
  await creation.getByLabel("Descrição").fill(expense);
  await creation.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await creation.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: account, exact: true }).click();
  await creation.getByLabel("Data").fill(`${month}-15`);
  await creation.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(creation).toBeHidden();

  const expenseRow = page.getByRole("listitem").filter({ hasText: expense });
  await expect(expenseRow).toContainText("-R$ 30,50");
  await expect(expenseRow).toContainText("Alimentação · Mercado");

  await page.goto("/lancamentos/novo");
  await expect(page.getByRole("heading", { name: "Novo lançamento" })).toBeVisible();
  await page.getByText("Receita", { exact: true }).click();
  await page.getByLabel("Valor (R$)").fill("75");
  await page.getByLabel("Descrição").fill(income);
  await page.getByLabel("Categoria", { exact: true }).click();
  await expect(page.getByRole("option", { name: "Mercado" })).toHaveCount(0);
  await page.getByRole("option", { name: "Salário", exact: true }).click();
  await page.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: account, exact: true }).click();
  await page.getByLabel("Data").fill(`${month}-15`);
  await page.getByRole("button", { name: "Criar lançamento" }).click();

  const summary = page.getByLabel("Resumo do mês");
  await expect(summary).toContainText("R$ 44,50");
  await expect(page.getByRole("listitem").filter({ hasText: income })).toContainText("+R$ 75,00");
  const filter = page.getByRole("navigation", { name: "Filtrar lançamentos" });
  await filter.getByRole("link", { name: "Receitas" }).click();
  await expect(expenseRow).toHaveCount(0);
  // O resumo acompanha o filtro: só a receita conta.
  await expect(summary).toContainText("R$ 75,00");
  await expect(summary).not.toContainText("R$ 44,50");
  await filter.getByRole("link", { name: "Todos" }).click();

  await page.goto("/contas");
  await expect(card).toContainText("R$ 144,50");
  await page.goto(`/lancamentos?mes=${month}`);

  await expenseRow.getByRole("button", { name: `Ações para ${expense}` }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  const edit = page.getByRole("dialog", { name: "Editar lançamento" });
  await expect(edit.getByLabel("Valor (R$)")).toHaveValue("30,50");
  await edit.getByLabel("Valor (R$)").fill("40");
  await edit.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(expenseRow).toContainText("-R$ 40,00");
  await expect(summary).toContainText("R$ 35,00");

  await expenseRow.getByRole("button", { name: `Ações para ${expense}` }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  const removal = page.getByRole("dialog", { name: "Excluir lançamento" });
  await removal.getByRole("button", { name: "Excluir lançamento" }).click();
  // Só navega depois de a action terminar (o diálogo fecha ao concluir).
  await expect(removal).toBeHidden();
  await expect(page.getByText("Lançamento excluído.")).toBeVisible();
  await expect(expenseRow).toHaveCount(0);
  await page.goto("/contas");
  await expect(card).toContainText("R$ 175,00");
});
