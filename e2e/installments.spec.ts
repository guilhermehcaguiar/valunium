import { expect, test } from "@playwright/test";

test("compra parcelada em três faturas", async ({ page }, testInfo) => {
  const name = `Cartão E2E ${testInfo.project.name} ${Date.now()}`;
  const month = testInfo.project.name === "mobile" ? "2041-04" : "2041-03";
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
  await form.getByLabel("Valor (R$)").fill("100");
  await form.getByLabel("Descrição").fill("Compra E2E");
  await form.getByLabel("Categoria", { exact: true }).click();
  await page.getByRole("option", { name: "Mercado", exact: true }).click();
  await form.getByLabel("Data").fill(`${month}-10`);
  await form.getByLabel("Parcelas").fill("3");
  await form.getByRole("button", { name: "Criar lançamento" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();
  await page.goto(`/lancamentos?mes=${month}`);
  await expect(page.getByText("Compra E2E (1/3)")).toBeVisible();
  await page.goto("/contas");
  await page
    .getByRole("listitem")
    .filter({ hasText: name })
    .getByRole("button", { name: `Ações para ${name}` })
    .click();
  await page.getByRole("menuitem", { name: "Ver faturas" }).click();
  await page.waitForURL(/\/faturas/);
  const url = new URL(page.url());
  const [year, numericMonth] = month.split("-").map(Number);
  const statementMonth = new Date(Date.UTC(year, numericMonth, 1)).toISOString().slice(0, 7);
  url.searchParams.set("mes", statementMonth);
  await page.goto(url.toString());
  for (const [index, value] of [
    [1, "R$ 33,34"],
    [2, "R$ 33,33"],
    [3, "R$ 33,33"],
  ] as const) {
    await expect(page.getByLabel("Total da fatura")).toHaveText(value);
    await expect(page.getByText(`Compra E2E (${index}/3)`)).toBeVisible();
    if (index < 3) await page.getByRole("link", { name: "Próximo mês" }).click();
  }
});
