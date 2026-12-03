import { expect, test } from "@playwright/test";

test("previstos futuros não alteram a projeção do mês corrente", async ({ page }, testInfo) => {
  const account = `Conta E2E projeção ${testInfo.project.name} ${Date.now()}`;
  const description = `Previsto E2E projeção ${testInfo.project.name} ${Date.now()}`;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
  }).format(new Date());
  const [year, month] = today.split("-").map(Number);
  const offset = testInfo.project.name === "mobile" ? 9 : 8;
  const target = new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(account);
  await dialog.getByLabel("Saldo inicial (R$)").fill("100,00");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Conta criada.").last()).toBeVisible();
  await page.goto("/recorrencias");
  await page.getByLabel("Descrição").fill(description);
  await page.getByLabel("Valor (R$)").fill("30,00");
  await page.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: account, exact: true }).click();
  await page.getByLabel("Categoria").click();
  await page.getByRole("option", { name: "Alimentação › Mercado", exact: true }).click();
  await page.getByLabel("Início").fill(`${target}-15`);
  await page.getByRole("button", { name: "Criar recorrência" }).click();
  await expect(page.getByText("Recorrência criada.")).toBeVisible();
  await page.goto("/contas");
  const row = page.getByRole("listitem").filter({ hasText: account });
  await expect(row).toContainText("100,00");
  await page.goto(`/contas?mes=${target}`);
  await expect(row).toContainText("Previsto no fim de");
  await expect(row).toContainText("70,00");
});
