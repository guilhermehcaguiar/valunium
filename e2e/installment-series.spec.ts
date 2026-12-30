import { expect, test } from "@playwright/test";

test("exclui parcelas a partir da segunda", async ({ page }, testInfo) => {
  const name = `Cartão E2E ${testInfo.project.name} ${Date.now()}`;
  const month = testInfo.project.name === "mobile" ? "2041-12" : "2041-11";
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel("Tipo").click();
  await page.getByRole("option", { name: "Cartão de crédito" }).click();
  await dialog.getByLabel("Limite (R$)").fill("1000");
  await dialog.getByLabel("Dia de fechamento").fill("10");
  await dialog.getByLabel("Dia de vencimento").fill("17");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Conta criada.").last()).toBeVisible();
  await page.goto("/painel");
  await page
    .getByRole("link", { name: "Novo lançamento", exact: true })
    .filter({ visible: true })
    .click();
  const form = page.getByRole("dialog", { name: "Novo lançamento" });
  await form.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name, exact: true }).click();
  await form.getByLabel("Valor (R$)").fill("100");
  await form.getByLabel("Descrição").fill("Série parcelada E2E");
  await form.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await form.getByLabel("Data").fill(`${month}-05`);
  await form.getByLabel("Parcelas").fill("3");
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();
  const [year, numericMonth] = month.split("-").map(Number);
  const monthAt = (offset: number) =>
    new Date(Date.UTC(year, numericMonth - 1 + offset, 1)).toISOString().slice(0, 7);
  await page.goto(`/lancamentos?mes=${monthAt(2)}`);
  await expect(page.getByText("Série parcelada E2E (3/3)")).toBeVisible();
  await page.goto(`/lancamentos?mes=${monthAt(1)}`);
  await page.getByRole("button", { name: "Ações para Série parcelada E2E (2/3)" }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  const remove = page.getByRole("dialog", { name: "Excluir parcelas" });
  await remove.getByLabel("Este e os próximos").check();
  await remove.getByRole("button", { name: "Excluir" }).click();
  await expect(remove.getByRole("alert")).toBeVisible();
  await remove.getByLabel("Este e os próximos").check();
  await remove.getByLabel("Incluir lançamentos já confirmados").check();
  await remove.getByRole("button", { name: "Excluir" }).click();
  await expect(remove).toBeHidden();
  await expect(page.getByText("Série excluída.")).toBeVisible();
  for (const offset of [1, 2]) {
    await page.goto(`/lancamentos?mes=${monthAt(offset)}`);
    await expect(
      page
        .getByLabel("Resumo do mês")
        .locator("dt")
        .filter({ hasText: /^Despesas$/ }),
    ).toBeVisible();
    await expect(page.getByText(`Série parcelada E2E (${offset + 1}/3)`)).toHaveCount(0);
  }
  await page.goto(`/lancamentos?mes=${month}`);
  await expect(page.getByText("Série parcelada E2E (1/3)")).toBeVisible();
});

test("redistribui o novo valor total da compra parcelada", async ({ page }, testInfo) => {
  const name = `Cartão E2E edição ${testInfo.project.name} ${Date.now()}`;
  const description = `Compra E2E edição ${testInfo.project.name} ${Date.now()}`;
  const month = testInfo.project.name === "mobile" ? "2043-06" : "2043-02";
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const card = page.getByRole("dialog", { name: "Nova conta" });
  await card.getByLabel("Nome").fill(name);
  await card.getByLabel("Tipo").click();
  await page.getByRole("option", { name: "Cartão de crédito" }).click();
  await card.getByLabel("Limite (R$)").fill("1000");
  await card.getByLabel("Dia de fechamento").fill("10");
  await card.getByLabel("Dia de vencimento").fill("17");
  await card.getByRole("button", { name: "Criar conta" }).click();
  await expect(card).toBeHidden();
  await page.goto("/painel");
  await page
    .getByRole("link", { name: "Novo lançamento", exact: true })
    .filter({ visible: true })
    .click();
  const form = page.getByRole("dialog", { name: "Novo lançamento" });
  await form.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name, exact: true }).click();
  await form.getByLabel("Valor (R$)").fill("100");
  await form.getByLabel("Descrição").fill(description);
  await form.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await form.getByLabel("Data").fill(`${month}-05`);
  await form.getByLabel("Parcelas").fill("3");
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form).toBeHidden();
  await page.goto(`/lancamentos?mes=${month}`);
  await page.getByRole("button", { name: `Ações para ${description} (1/3)` }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  const edit = page.getByRole("dialog", { name: "Editar parcelas" });
  await edit.getByLabel("Novo valor total da compra (R$, opcional)").fill("120,01");
  await edit.getByText("Todos", { exact: true }).click();
  await edit.getByLabel("Incluir lançamentos já confirmados").check();
  await edit.getByRole("button", { name: "Salvar" }).click();
  await expect(edit).toBeHidden();
  const [year, numericMonth] = month.split("-").map(Number);
  for (let index = 0; index < 3; index++) {
    const current = new Date(Date.UTC(year, numericMonth - 1 + index, 1)).toISOString().slice(0, 7);
    await page.goto(`/lancamentos?mes=${current}`);
    await expect(
      page.getByRole("listitem").filter({ hasText: `${description} (${index + 1}/3)` }),
    ).toContainText(index === 0 ? "40,01" : "40,00");
  }
});
