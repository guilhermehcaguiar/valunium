import { expect, test } from "@playwright/test";

test("lista as categorias padrão em dois níveis", async ({ page }) => {
  await page.goto("/categorias");
  const moradia = page
    .getByRole("listitem")
    .filter({ hasText: /^Moradia/ })
    .first();
  await expect(moradia).toBeVisible();
  await expect(page.getByRole("list", { name: "Subcategorias de Moradia" })).toContainText(
    "Aluguel",
  );
  await page.getByRole("tab", { name: "Receitas" }).click();
  await expect(page.getByText("Salário", { exact: true })).toBeVisible();
});

test("cria, renomeia e arquiva categoria e subcategoria", async ({ page }, testInfo) => {
  const name = `E2E ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/categorias");
  await page.getByRole("tab", { name: "Receitas" }).click();
  const panel = page.getByRole("tabpanel");

  await panel.getByRole("button", { name: "Nova categoria" }).click();
  await page.getByRole("dialog").getByLabel("Nome").fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  const card = panel.getByRole("listitem").filter({ hasText: name }).first();
  await expect(card).toBeVisible();

  await card.getByRole("button", { name: `Ações para ${name}` }).click();
  await page.getByRole("menuitem", { name: "Nova subcategoria" }).click();
  await expect(page.getByRole("dialog")).toContainText(`Nova subcategoria em ${name}`);
  await page.getByRole("dialog").getByLabel("Nome").fill("Bônus");
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  await expect(panel.getByRole("list", { name: `Subcategorias de ${name}` })).toContainText(
    "Bônus",
  );

  await card.getByRole("button", { name: `Ações para ${name}` }).click();
  await page.getByRole("menuitem", { name: "Renomear" }).click();
  await page.getByRole("dialog").getByLabel("Nome").fill(`${name} renomeada`);
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  const renamed = panel
    .getByRole("listitem")
    .filter({ hasText: `${name} renomeada` })
    .first();
  await expect(renamed).toBeVisible();

  await renamed.getByRole("button", { name: `Ações para ${name} renomeada` }).click();
  await page.getByRole("menuitem", { name: "Arquivar" }).click();
  await expect(panel.getByText(`${name} renomeada`)).toHaveCount(0);
});

test("mescla categorias, move lançamentos para o destino e arquiva a origem", async ({
  page,
}, testInfo) => {
  const sourceName = `E2E origem ${testInfo.project.name} ${Date.now()}`;
  const targetName = `E2E destino ${testInfo.project.name} ${Date.now()}`;
  const accountName = `E2E conta mesclagem ${testInfo.project.name} ${Date.now()}`;
  const description = `E2E lançamento mesclagem ${testInfo.project.name} ${Date.now()}`;

  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const accountDialog = page.getByRole("dialog", { name: "Nova conta" });
  await accountDialog.getByLabel("Nome").fill(accountName);
  await accountDialog.getByLabel("Saldo inicial (R$)").fill("100");
  await accountDialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(accountDialog).toBeHidden();

  await page.goto("/categorias");
  const expensePanel = page.getByRole("tabpanel");
  for (const categoryName of [sourceName, targetName]) {
    await expensePanel.getByRole("button", { name: "Nova categoria" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nome").fill(categoryName);
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(
      expensePanel.getByRole("listitem").filter({ hasText: categoryName }).first(),
    ).toBeVisible();
  }

  await page.goto("/lancamentos/novo");
  await page.getByLabel("Valor (R$)").fill("12,50");
  await page.getByLabel("Descrição").fill(description);
  await page.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: sourceName, exact: true }).click();
  await page.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: accountName, exact: true }).click();
  // Mês fixo por projeto: não interfere no mês corrente nem nos outros specs.
  const month = testInfo.project.name === "mobile" ? "2040-10" : "2040-09";
  await page.getByLabel("Data").fill(`${month}-15`);
  await page.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: description })).toBeVisible();

  await page.goto("/categorias");
  const sourceCard = page
    .getByRole("tabpanel")
    .getByRole("listitem")
    .filter({ hasText: sourceName })
    .first();
  await sourceCard.getByRole("button", { name: `Ações para ${sourceName}` }).click();
  await page.getByRole("menuitem", { name: "Mesclar" }).click();
  const mergeDialog = page.getByRole("dialog");
  await mergeDialog.getByLabel("Categoria de destino").click();
  await page.getByRole("option", { name: targetName, exact: true }).click();
  await mergeDialog.getByRole("button", { name: "Mesclar", exact: true }).click();
  await expect(mergeDialog).toContainText(`Mesclar “${sourceName}” em “${targetName}”?`);
  await mergeDialog.getByRole("button", { name: "Confirmar mesclagem" }).click();
  await expect(mergeDialog).toBeHidden();
  await expect(page.getByRole("tabpanel").getByText(sourceName, { exact: true })).toHaveCount(0);

  await page.goto(`/lancamentos?mes=${month}`);
  const transaction = page.getByRole("listitem").filter({ hasText: description });
  await expect(transaction).toBeVisible();
  await expect(transaction).toContainText(targetName);
});
