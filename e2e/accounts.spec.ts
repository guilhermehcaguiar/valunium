import { expect, test } from "@playwright/test";

test("cria, edita e arquiva uma conta com saldo derivado", async ({ page }, testInfo) => {
  const name = `Conta E2E ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/contas");

  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel("Saldo inicial (R$)").fill("1.234,56");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();

  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toContainText("Conta corrente");
  await expect(card).toContainText("R$ 1.234,56");

  await card.getByRole("button", { name: `Ações para ${name}` }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  const edit = page.getByRole("dialog", { name: "Editar conta" });
  await expect(edit.getByLabel("Saldo inicial (R$)")).toHaveValue("1.234,56");
  await edit.getByLabel("Saldo inicial (R$)").fill("-50");
  await edit.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(card).toContainText("-R$ 50,00");

  await card.getByRole("button", { name: `Ações para ${name}` }).click();
  await page.getByRole("menuitem", { name: "Arquivar" }).click();
  await expect(card).toHaveCount(0);
  await page.getByText("Contas arquivadas", { exact: false }).click();
  const archived = page.getByRole("listitem").filter({ hasText: name });
  await archived.getByRole("button", { name: "Reativar" }).click();
  await expect(archived.getByRole("button", { name: "Reativar" })).toHaveCount(0);
  await expect(page.getByRole("listitem").filter({ hasText: name })).toContainText("-R$ 50,00");
});

test("valida o saldo inicial digitado", async ({ page }) => {
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill("Conta inválida");
  await dialog.getByLabel("Saldo inicial (R$)").fill("12,345");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog.getByText("Valor inválido. Ex.: 1.234,56")).toBeVisible();
});
