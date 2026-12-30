import { expect, test } from "@playwright/test";

test("painel mostra fatura pendente e abre a fatura do cartão", async ({ page }, testInfo) => {
  const name = `Cartão E2E painel ${testInfo.project.name} ${Date.now()}`;
  // Mês passado: a fatura já fechou e está em aberto, que é o que o painel mostra.
  const month = testInfo.project.name === "mobile" ? "2025-08" : "2025-07";
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel("Tipo").click();
  await page.getByRole("option", { name: "Cartão de crédito" }).click();
  await dialog.getByLabel("Limite (R$)").fill("1000,00");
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
  await form.getByLabel("Valor (R$)").fill("120,00");
  await form.getByLabel("Descrição").fill(`Compra E2E painel ${name}`);
  await form.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await form.getByLabel("Data").fill(`${month}-05`);
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  // A compra cai numa fatura já fechada: o app pede confirmação explícita (ticket 17).
  await expect(form.getByRole("alert")).toContainText("confirmação");
  await form.getByLabel("Confirmo alterar uma fatura fechada").check();
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();
  // O painel mostra só as 3 faturas mais urgentes; "Ver todas" lista o resto.
  await page.goto("/painel?faturas=todas");
  const item = page
    .getByRole("region", { name: "Faturas" })
    .getByRole("link")
    .filter({ hasText: name });
  await expect(item).toContainText("120,00");
  await expect(item).toContainText(`17/${month.slice(5)}/${month.slice(0, 4)}`);
  await item.click();
  await expect(page.getByLabel("Total da fatura")).toContainText("120,00");
  await expect(page.getByText(/Limite disponível:.*880,00/)).toBeVisible();
});
