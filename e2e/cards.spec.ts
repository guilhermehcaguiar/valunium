import { expect, test } from "@playwright/test";

test("cria cartão e atribui compras às faturas", async ({ page }, testInfo) => {
  const name = `Cartão E2E ${testInfo.project.name} ${Date.now()}`;
  const month = testInfo.project.name === "mobile" ? "2041-02" : "2041-01";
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
  for (const [day, value] of [
    ["05", "30"],
    ["12", "40"],
  ]) {
    await page.goto("/painel");
    await page
      .getByRole("link", { name: "Novo lançamento", exact: true })
      .filter({ visible: true })
      .click();
    const form = page.getByRole("dialog", { name: "Novo lançamento" });
    await form.getByLabel("Valor (R$)").fill(value);
    await form.getByLabel("Descrição").fill(`Compra E2E ${day}`);
    await form.getByLabel("Categoria", { exact: true }).click();
    await page.getByRole("option", { name: "Mercado", exact: true }).click();
    await form.getByLabel("Conta", { exact: true }).click();
    await page.getByRole("option", { name, exact: true }).click();
    await form.getByLabel("Data").fill(`${month}-${day}`);
    await form.getByRole("button", { name: "Criar lançamento" }).click();
    await expect(form).toBeHidden();
    await expect(page.getByText("Lançamento criado.")).toBeVisible();
  }
  await page.goto("/contas");
  await page
    .getByRole("listitem")
    .filter({ hasText: name })
    .getByRole("button", { name: `Ações para ${name}` })
    .click();
  await page.getByRole("menuitem", { name: "Ver faturas" }).click();
  await page.waitForURL(/\/faturas/);
  const url = new URL(page.url());
  url.searchParams.set("mes", month);
  await page.goto(url.toString());
  await expect(page.getByText("Compra E2E 05")).toBeVisible();
  await expect(page.getByLabel("Total da fatura")).toHaveText("R$ 30,00");
  await expect(page.getByText("Compra E2E 12")).toHaveCount(0);
  await page.getByRole("link", { name: "Próximo mês" }).click();
  await expect(page.getByText("Compra E2E 12")).toBeVisible();
  await expect(page.getByLabel("Total da fatura")).toHaveText("R$ 40,00");
  await expect(page.getByText("Compra E2E 05")).toHaveCount(0);
});
