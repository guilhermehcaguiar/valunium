import { expect, test } from "@playwright/test";

test("cria recorrência mensal e vê previstos nos meses seguintes", async ({ page }, testInfo) => {
  const account = `Conta E2E recorrência ${testInfo.project.name} ${Date.now()}`;
  const description = `Recorrência E2E ${testInfo.project.name} ${Date.now()}`;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
  }).format(new Date());
  const [year, month] = today.split("-").map(Number);
  const offset = testInfo.project.name === "mobile" ? 3 : 2;
  const monthAt = (n: number) =>
    new Date(Date.UTC(year, month - 1 + n, 1)).toISOString().slice(0, 7);
  const first = monthAt(offset);
  const next = monthAt(offset + 1);
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(account);
  await dialog.getByLabel("Saldo inicial (R$)").fill("0");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Conta criada.").last()).toBeVisible();
  await page.goto("/recorrencias");
  await page.getByLabel("Descrição").fill(description);
  await page.getByLabel("Valor (R$)").fill("30,50");
  await page.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: account, exact: true }).click();
  await page.getByLabel("Categoria").click();
  await page.getByRole("option", { name: "Alimentação › Mercado", exact: true }).click();
  await page.getByLabel("Início").fill(`${first}-15`);
  await page.getByRole("button", { name: "Criar recorrência" }).click();
  await expect(page.getByText("Recorrência criada.")).toBeVisible();
  for (const month of [first, next]) {
    await page.goto(`/lancamentos?mes=${month}`);
    const row = page.getByRole("listitem").filter({ hasText: description });
    await expect(row).toContainText("Previsto");
    await expect(row).toContainText("30,50");
  }
});
