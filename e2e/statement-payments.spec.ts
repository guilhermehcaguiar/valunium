import { expect, test } from "@playwright/test";

test("pagamento parcial e restante de fatura de cartão", async ({ page }, testInfo) => {
  test.slow(); // fluxo longo: cartão, compra, dois pagamentos e conferências em dois meses
  const suffix = `${testInfo.project.name} ${Date.now()}`;
  const card = `Cartão E2E pagamento ${suffix}`;
  const source = `Conta E2E pagamento ${suffix}`;
  const month = testInfo.project.name === "mobile" ? "2025-06" : "2025-05";
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  let dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(source);
  await dialog.getByLabel("Saldo inicial (R$)").fill("500,00");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Conta criada.").last()).toBeVisible();
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(card);
  await dialog.getByLabel("Tipo").click();
  await page.getByRole("option", { name: "Cartão de crédito" }).click();
  await dialog.getByLabel("Limite (R$)").fill("1000,00");
  await dialog.getByLabel("Dia de fechamento").fill("10");
  await dialog.getByLabel("Dia de vencimento").fill("17");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();
  // Dois avisos "Conta criada." ficam empilhados: confere a conta na lista.
  await expect(page.getByRole("listitem").filter({ hasText: card })).toBeVisible();
  await page.goto("/painel");
  await page
    .getByRole("link", { name: "Novo lançamento", exact: true })
    .filter({ visible: true })
    .click();
  const form = page.getByRole("dialog", { name: "Novo lançamento" });
  await form.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: card, exact: true }).click();
  await form.getByLabel("Valor (R$)").fill("100,00");
  await form.getByLabel("Descrição").fill(`Compra E2E ${suffix}`);
  await form.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await form.getByLabel("Data").fill(`${month}-05`);
  await form.getByLabel("Confirmo alterar uma fatura fechada").check();
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();
  await page.goto("/contas");
  await page
    .getByRole("listitem")
    .filter({ hasText: card })
    .getByRole("button", { name: `Ações para ${card}` })
    .click();
  await page.getByRole("menuitem", { name: "Ver faturas" }).click();
  await page.waitForURL(/\/faturas/);
  const url = new URL(page.url());
  url.searchParams.set("mes", month);
  await page.goto(url.toString());
  const todayMonth = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
  })
    .format(new Date())
    .slice(0, 7);
  await page.goto(`/lancamentos?mes=${todayMonth}`);
  const expenseBefore = await page
    .locator("dt")
    .filter({ hasText: /^Despesas$/ })
    .locator("..")
    .textContent();
  await page.goto(url.toString());
  for (const [amount, balance, status] of [
    ["40,00", "460,00", "Parcialmente paga"],
    ["60,00", "400,00", "Paga"],
  ]) {
    await page.getByRole("button", { name: "Pagar fatura" }).click();
    const payment = page.getByRole("dialog", { name: "Pagar fatura" });
    await payment.getByLabel("Conta de origem").click();
    await page.getByRole("option", { name: source, exact: true }).click();
    await payment.getByLabel("Valor (R$)").fill(amount);
    await payment.getByRole("button", { name: "Criar lançamento" }).click();
    await expect(payment.getByRole("alert")).toContainText("confirmação");
    await payment.getByLabel("Confirmo alterar uma fatura fechada").check();
    await payment.getByRole("button", { name: "Criar lançamento" }).click();
    await expect(payment).toBeHidden();
    await expect(page.getByText("Pagamento registrado.").last()).toBeVisible();
    await expect(page.getByText(status, { exact: true })).toBeVisible();
    await page.goto(`/lancamentos?mes=${todayMonth}`);
    const paymentRow = page
      .getByRole("listitem")
      .filter({ hasText: source })
      .filter({ hasText: "Pagamento de fatura" })
      .first();
    await paymentRow.getByRole("button", { name: "Ações para Pagamento de fatura" }).click();
    await expect(page.getByRole("menuitem", { name: "Editar" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Excluir" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.goto("/contas");
    await expect(page.getByRole("listitem").filter({ hasText: source })).toContainText(balance);
    await page.goto(`/lancamentos?mes=${todayMonth}`);
    await expect(
      page
        .locator("dt")
        .filter({ hasText: /^Despesas$/ })
        .locator(".."),
    ).toHaveText(expenseBefore ?? "");
    await page.goto(url.toString());
  }
  await expect(page.getByText(/Restante:.*0,00/)).toBeVisible();
  await expect(page.getByText(/Limite disponível:.*1.000,00/)).toBeVisible();
  await expect(page.getByText("Paga", { exact: true })).toBeVisible();
});
