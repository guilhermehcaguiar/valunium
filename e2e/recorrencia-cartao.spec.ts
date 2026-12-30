import { expect, test } from "@playwright/test";

test("confirma assinatura no cartão e atribui à fatura correta", async ({ page }, testInfo) => {
  const name = `Cartão E2E assinatura ${testInfo.project.name} ${Date.now()}`;
  const description = `Assinatura E2E ${testInfo.project.name} ${Date.now()}`;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
  }).format(new Date());
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day - 20)).toISOString().slice(0, 10);
  const [purchaseYear, purchaseMonth] = date.split("-").map(Number);
  const statementMonth = new Date(Date.UTC(purchaseYear, purchaseMonth, 1))
    .toISOString()
    .slice(0, 7);
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const card = page.getByRole("dialog", { name: "Nova conta" });
  await card.getByLabel("Nome").fill(name);
  await card.getByLabel("Tipo").click();
  await page.getByRole("option", { name: "Cartão de crédito" }).click();
  await card.getByLabel("Limite (R$)").fill("1000");
  await card.getByLabel("Dia de fechamento").fill("1");
  await card.getByLabel("Dia de vencimento").fill("10");
  await card.getByRole("button", { name: "Criar conta" }).click();
  await expect(card).toBeHidden();
  await page.goto("/recorrencias");
  await page.getByLabel("Descrição").fill(description);
  await page.getByLabel("Valor (R$)").fill("30,50");
  await page.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name, exact: true }).click();
  await page.getByLabel("Categoria").click();
  await page.getByRole("option", { name: "Alimentação › Mercado", exact: true }).click();
  await page.getByLabel("Início").fill(date);
  await page.getByRole("button", { name: "Criar recorrência" }).click();
  await expect(page.getByText("Recorrência criada.")).toBeVisible();
  await page.goto("/contas");
  const cardRow = page.getByRole("listitem").filter({ hasText: name });
  await cardRow.getByRole("button", { name: `Ações para ${name}` }).click();
  await page.getByRole("menuitem", { name: "Ver faturas" }).click();
  await page.waitForURL(/\/faturas/);
  const statementUrl = new URL(page.url());
  statementUrl.searchParams.set("mes", statementMonth);
  await page.goto(statementUrl.toString());
  await expect(page.getByLabel("Total da fatura")).toHaveText("R$ 0,00");
  await page.goto(`/lancamentos?mes=${date.slice(0, 7)}`);
  const row = page.getByRole("listitem").filter({ hasText: description });
  await row.getByRole("button", { name: "Confirmar" }).click();
  const confirm = page.getByRole("dialog", { name: "Confirmar previsto" });
  if (`${statementMonth}-01` <= today) {
    await confirm.getByRole("button", { name: "Confirmar" }).click();
    await expect(confirm.getByRole("alert")).toBeVisible();
  }
  await confirm.getByLabel("Confirmo alterar uma fatura fechada").check();
  await confirm.getByRole("button", { name: "Confirmar" }).click();
  await expect(confirm).toBeHidden();
  await page.goto(statementUrl.toString());
  await expect(page.getByLabel("Total da fatura")).toHaveText("R$ 30,50");
  await expect(page.getByText(description)).toBeVisible();
});
