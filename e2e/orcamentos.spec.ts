import { expect, test } from "@playwright/test";

test("define, edita e remove o orçamento de uma categoria E2E", async ({ page }, testInfo) => {
  const name = `E2E orçamento ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/categorias");
  await page.getByRole("tabpanel").getByRole("button", { name: "Nova categoria" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toBeHidden();

  await page.goto("/orcamentos");
  await page.getByRole("button", { name: "Definir orçamento" }).click();
  const form = page.getByRole("dialog", { name: "Definir orçamento" });
  await form.getByLabel("Categoria").click();
  await page.getByRole("option", { name, exact: true }).click();
  await form.getByLabel("Limite mensal (R$)").fill("abc");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByText("Informe um valor válido")).toBeVisible();
  await form.getByLabel("Limite mensal (R$)").fill("500,00");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form).toBeHidden();

  const row = page
    .getByRole("list", { name: "Orçamentos por categoria" })
    .getByRole("listitem")
    .filter({ hasText: name });
  await expect(row).toContainText("de R$ 500,00");

  await row.getByRole("button", { name: `Editar orçamento de ${name}` }).click();
  const edit = page.getByRole("dialog", { name });
  await edit.getByLabel("Limite mensal (R$)").fill("750,00");
  await edit.getByRole("button", { name: "Salvar" }).click();
  await expect(edit).toBeHidden();
  await expect(row).toContainText("de R$ 750,00");

  await row.getByRole("button", { name: `Remover orçamento de ${name}` }).click();
  await expect(row).toHaveCount(0);
});
