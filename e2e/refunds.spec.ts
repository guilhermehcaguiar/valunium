import { expect, test } from "@playwright/test";

test("estorno reduz a fatura", async ({ page }, testInfo) => {
  const name = `Cartão E2E ${testInfo.project.name} ${Date.now()}`;
  const month = testInfo.project.name === "mobile" ? "2041-08" : "2041-07";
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
  await form.getByText("Estorno", { exact: true }).click();
  await form.getByLabel("Valor (R$)").fill("20");
  await form.getByLabel("Descrição").fill("Estorno E2E");
  await form.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await form.getByLabel("Data").fill(`${month}-05`);
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();
  await page.goto("/painel");
  await page
    .getByRole("link", { name: "Novo lançamento", exact: true })
    .filter({ visible: true })
    .click();
  const purchaseForm = page.getByRole("dialog", { name: "Novo lançamento" });
  await purchaseForm.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name, exact: true }).click();
  await purchaseForm.getByLabel("Valor (R$)").fill("100");
  await purchaseForm.getByLabel("Descrição").fill("Compra E2E");
  await purchaseForm.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await purchaseForm.getByLabel("Data").fill(`${month}-05`);
  await purchaseForm.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(purchaseForm).toBeHidden();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();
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
  await expect(page.getByLabel("Total da fatura")).toHaveText("R$ 80,00");
  await expect(page.getByText("Estorno E2E")).toBeVisible();
  await expect(page.getByText("Compra E2E")).toBeVisible();
});
