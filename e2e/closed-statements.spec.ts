import { expect, test } from "@playwright/test";

test("compra em fatura fechada exige confirmação", async ({ page }, testInfo) => {
  test.slow(); // fluxo longo: cartão, pagamento, edições confirmadas, estorno e parcelado
  const name = `Cartão E2E ${testInfo.project.name} ${Date.now()}`;
  const month = testInfo.project.name === "mobile" ? "2025-02" : "2025-01";
  const source = `Conta E2E fechada ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const sourceDialog = page.getByRole("dialog", { name: "Nova conta" });
  await sourceDialog.getByLabel("Nome").fill(source);
  await sourceDialog.getByLabel("Saldo inicial (R$)").fill("500,00");
  await sourceDialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(sourceDialog).toBeHidden();
  await expect(page.getByText("Conta criada.").last()).toBeVisible();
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
  await form.getByLabel("Descrição").fill("Compra fechada E2E");
  await form.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await form.getByLabel("Data").fill(`${month}-05`);
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form.getByRole("alert")).toContainText("confirmação");
  await form.getByLabel("Confirmo alterar uma fatura fechada").check();
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();
  await page.goto("/contas");
  await page
    .getByRole("listitem")
    .filter({ hasText: name })
    .getByRole("button", { name: `Ações para ${name}` })
    .click();
  await page.getByRole("menuitem", { name: "Ver faturas" }).click();
  await page.waitForURL(/\/faturas/);
  const statementUrl = new URL(page.url());
  statementUrl.searchParams.set("mes", month);
  await page.goto(statementUrl.toString());
  await page.getByRole("button", { name: "Pagar fatura" }).click();
  const payment = page.getByRole("dialog", { name: "Pagar fatura" });
  await payment.getByLabel("Conta de origem").click();
  await page.getByRole("option", { name: source, exact: true }).click();
  await payment.getByLabel("Confirmo alterar uma fatura fechada").check();
  await payment.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(payment).toBeHidden();
  await expect(page.getByText("Pagamento registrado.")).toBeVisible();
  await expect(page.getByText("Paga", { exact: true })).toBeVisible();
  await page.goto(`/lancamentos?mes=${month}`);
  await page.getByRole("button", { name: "Ações para Compra fechada E2E" }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  const edit = page.getByRole("dialog", { name: "Editar lançamento" });
  await edit.getByLabel("Descrição").fill("Compra fechada E2E editada");
  await edit.getByLabel("Valor (R$)").fill("120,00");
  await edit.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(edit.getByRole("alert")).toContainText("confirmação");
  await edit.getByLabel("Confirmo alterar uma fatura fechada").check();
  await edit.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText("Compra fechada E2E editada")).toBeVisible();
  await page.goto(statementUrl.toString());
  await expect(page.getByLabel("Total da fatura")).toContainText("120,00");
  await expect(page.getByText(/Pago:.*100,00/)).toBeVisible();
  await expect(page.getByText(/Restante:.*20,00/)).toBeVisible();
  await expect(page.getByText("Fechada", { exact: true })).toBeVisible();
  await expect(page.getByText("Parcialmente paga", { exact: true })).toBeVisible();
  await page.goto(`/lancamentos?mes=${month}`);
  await page
    .getByRole("link", { name: "Novo lançamento", exact: true })
    .filter({ visible: true })
    .click();
  const refund = page.getByRole("dialog", { name: "Novo lançamento" });
  await refund.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name, exact: true }).click();
  await refund.getByText("Estorno", { exact: true }).click();
  await refund.getByLabel("Valor (R$)").fill("10,00");
  await refund.getByLabel("Descrição").fill("Estorno fechado E2E");
  await refund.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await refund.getByLabel("Data").fill(`${month}-05`);
  await refund.getByLabel("Confirmo alterar uma fatura fechada").check();
  await refund.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(refund).toBeHidden();
  await expect(page.getByText("Lançamento criado.").last()).toBeVisible();
  await page.goto(`/lancamentos?mes=${month}&tipo=expense`);
  await expect(page.getByText("Estorno fechado E2E")).toBeVisible();
  await page.getByRole("button", { name: "Ações para Estorno fechado E2E" }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  const refundEdit = page.getByRole("dialog", { name: "Editar lançamento" });
  await refundEdit.getByLabel("Descrição").fill("Estorno editado E2E");
  await refundEdit.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(refundEdit.getByRole("alert")).toContainText("confirmação");
  await refundEdit.getByLabel("Confirmo alterar uma fatura fechada").check();
  await refundEdit.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(refundEdit).toBeHidden();
  await expect(page.getByText("Estorno editado E2E")).toBeVisible();
  await page.getByRole("button", { name: "Ações para Estorno editado E2E" }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  const remove = page.getByRole("dialog", { name: "Excluir lançamento" });
  await remove.getByRole("button", { name: "Excluir lançamento" }).click();
  await expect(remove.getByRole("alert")).toContainText("confirmação");
  await remove.getByLabel("Confirmo alterar uma fatura fechada").check();
  await remove.getByRole("button", { name: "Excluir lançamento" }).click();
  await expect(remove).toBeHidden();
});

test("reenvia parcelamento após recusa sem perder a quantidade", async ({ page }, testInfo) => {
  const name = `Cartão E2E reenvio ${testInfo.project.name} ${Date.now()}`;
  const month = testInfo.project.name === "mobile" ? "2025-04" : "2025-03";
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
  await form.getByLabel("Valor (R$)").fill("300,00");
  await form.getByLabel("Descrição").fill("Reenvio parcelado E2E");
  await form.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await form.getByLabel("Data").fill(`${month}-05`);
  await form.getByLabel("Parcelas").fill("3");
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form.getByRole("alert")).toContainText("confirmação");
  await expect(form.getByLabel("Parcelas")).toHaveValue("3");
  await form.getByLabel("Confirmo alterar uma fatura fechada").check();
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();
  await page.goto(`/lancamentos?mes=${month}`);
  await expect(page.getByText("Reenvio parcelado E2E (1/3)")).toBeVisible();
});
