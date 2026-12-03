import { expect, test } from "@playwright/test";

test("confirma previsto com valor ajustado e atualiza o saldo", async ({ page }, testInfo) => {
  const account = `Conta E2E confirmação ${testInfo.project.name} ${Date.now()}`;
  const description = `Previsto E2E confirmação ${testInfo.project.name} ${Date.now()}`;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
  }).format(new Date());
  const [year, month] = today.split("-").map(Number);
  const offset = testInfo.project.name === "mobile" ? 5 : 4;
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
  await page.goto(`/lancamentos?mes=${target}`);
  const row = page.getByRole("listitem").filter({ hasText: description });
  await row.getByRole("button", { name: "Confirmar" }).click();
  const confirmation = page.getByRole("dialog", { name: "Confirmar previsto" });
  await expect(confirmation.getByLabel("Data")).toHaveValue(today);
  await confirmation.getByLabel("Data").fill(today);
  await confirmation.getByLabel("Valor (R$)").fill("40,00");
  await confirmation.getByRole("button", { name: "Confirmar" }).click();
  await expect(confirmation).toBeHidden();
  await expect(page.getByText("Previsto confirmado.")).toBeVisible();
  await expect(row.getByRole("button", { name: "Confirmar" })).toHaveCount(0);
  await page.goto("/contas");
  await expect(page.getByRole("listitem").filter({ hasText: account })).toContainText("60,00");
});
