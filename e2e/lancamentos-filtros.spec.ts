import { expect, test } from "@playwright/test";

test("combina filtros de lançamentos e preserva-os na navegação", async ({ page }, testInfo) => {
  const month = testInfo.project.name === "mobile" ? "2042-02" : "2042-01";
  const account = `Conta E2E filtros ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(account);
  await dialog.getByLabel("Saldo inicial (R$)").fill("0");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();

  for (const [kind, description, category, amount] of [
    ["Despesa", "Café E2E filtros", "Mercado", "30"],
    ["Receita", "Salário E2E filtros", "Salário", "75"],
  ]) {
    await page.goto("/lancamentos/novo");
    await page.getByText(kind, { exact: true }).click();
    await page.getByLabel("Valor (R$)").fill(amount);
    await page.getByLabel("Descrição").fill(description);
    await page.getByLabel("Categoria", { exact: true }).click();
    await page.getByRole("option", { name: category, exact: true }).click();
    await page.getByLabel("Conta", { exact: true }).click();
    await page.getByRole("option", { name: account, exact: true }).click();
    await page.getByLabel("Data").fill(`${month}-15`);
    await page.getByRole("button", { name: "Criar lançamento" }).click();
    await expect(page.getByRole("heading", { name: "Lançamentos", exact: true })).toBeVisible();
  }
  await page.goto(`/lancamentos?mes=${month}`);
  await page.getByLabel("Buscar lançamentos").filter({ visible: true }).fill("cafe");
  await expect(page.getByText("Café E2E filtros")).toBeVisible();
  await expect(page.getByText("Salário E2E filtros")).toHaveCount(0);
  await expect(page.getByLabel("Resumo do mês")).toContainText("R$ 30,00");
  await expect(page.getByText("1 lançamento", { exact: false })).toBeVisible();
  await page.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: account, exact: true }).click();
  await expect(page).toHaveURL(/conta=/);
  await page.getByRole("link", { name: "Próximo mês" }).click();
  await expect(page).toHaveURL(/q=cafe/);
  await expect(page).toHaveURL(/conta=/);
  await page.getByRole("link", { name: "Limpar filtros" }).click();
  await expect(page).not.toHaveURL(/conta=|q=/);
});
