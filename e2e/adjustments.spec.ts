import { expect, test } from "@playwright/test";

test("ajusta saldo de conta investimento sem alterar resumo mensal", async ({ page }, testInfo) => {
  const name = `E2E Investimento ajuste ${testInfo.project.name} ${Date.now()}`;

  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const accountDialog = page.getByRole("dialog", { name: "Nova conta" });
  await accountDialog.getByLabel("Nome").fill(name);
  await accountDialog.getByLabel("Tipo").click();
  await page.getByRole("option", { name: "Investimento" }).click();
  await accountDialog.getByLabel("Saldo inicial (R$)").fill("1.000,00");
  await accountDialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(accountDialog).toBeHidden();
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toContainText("R$ 1.000,00");

  // O ajuste é lançado hoje; só este spec mexe no mês corrente, e ajustes não entram no resumo.
  await page.goto("/lancamentos");
  const before = (await page.getByLabel("Resumo do mês").textContent()) ?? "";

  await page.goto("/contas");
  await card.getByRole("button", { name: `Ações para ${name}` }).click();
  await page.getByRole("menuitem", { name: "Ajustar saldo" }).click();
  const adjustDialog = page.getByRole("dialog");
  await expect(adjustDialog.getByText(/Saldo atual:.*1\.000,00/)).toBeVisible();
  await adjustDialog.getByLabel("Novo saldo (R$)").fill("1.250,00");
  await adjustDialog.getByRole("button", { name: "Ajustar saldo" }).click();
  await expect(adjustDialog).toBeHidden();
  await expect(card).toContainText("R$ 1.250,00");

  await page.goto("/lancamentos");
  const adjustment = page.getByRole("listitem").filter({ hasText: name });
  await expect(adjustment).toContainText("Ajuste de saldo");
  await expect(adjustment).toContainText("R$ 250,00");
  await expect(page.getByLabel("Resumo do mês")).toHaveText(before);
});
