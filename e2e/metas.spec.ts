import { expect, test } from "@playwright/test";

test("cria meta, registra aporte, recusa retirada maior e exclui E2E", async ({
  page,
}, testInfo) => {
  const name = `E2E meta ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/metas");
  await page.getByRole("button", { name: "Nova meta" }).click();
  const form = page.getByRole("dialog", { name: "Nova meta" });
  await form.getByLabel("Nome", { exact: true }).fill(name);
  await form.getByLabel("Valor-alvo (R$)").fill("1000,00");
  await form.getByLabel("Prazo").fill("2044-12-31");
  await form.getByRole("button", { name: "Criar meta" }).click();
  await expect(form).toBeHidden();

  const card = page
    .getByRole("list", { name: "Suas metas" })
    .getByRole("listitem")
    .filter({ hasText: name });
  await card.getByRole("button", { name: "Guardar" }).click();
  const deposit = page.getByRole("dialog", { name: `Guardar em ${name}` });
  await deposit.getByLabel("Valor (R$)").fill("100,00");
  await deposit.getByRole("button", { name: "Guardar" }).click();
  await expect(deposit).toBeHidden();
  await expect(card).toContainText("R$ 100,00");
  await expect(card).toContainText("10%");

  await card.getByRole("button", { name: "Retirar" }).click();
  const withdraw = page.getByRole("dialog", { name: `Retirar em ${name}` });
  await withdraw.getByLabel("Valor (R$)").fill("150,00");
  await withdraw.getByRole("button", { name: "Retirar" }).click();
  await expect(withdraw.getByText("A retirada é maior que o valor guardado.")).toBeVisible();
  await withdraw
    .getByRole("button", { name: "Close" })
    .or(withdraw.getByRole("button", { name: "Fechar" }))
    .first()
    .click();

  await card.getByRole("button", { name: `Excluir meta ${name}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir meta" }).click();
  await expect(card).toHaveCount(0);
});
