import { expect, test } from "@playwright/test";

test("cria, edita e exclui transferência entre contas", async ({ page }, testInfo) => {
  const suffix = `${testInfo.project.name} ${Date.now()}`;
  const sourceName = `E2E Origem ${suffix}`;
  const destinationName = `E2E Destino ${suffix}`;
  const description = `E2E Reserva ${suffix}`;
  const month = testInfo.project.name === "mobile" ? "2040-04" : "2040-03";

  await page.goto("/contas");
  for (const [name, initial] of [
    [sourceName, "500"],
    [destinationName, "20"],
  ]) {
    await page.getByRole("button", { name: "Nova conta" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Nova conta" });
    await dialog.getByLabel("Nome").fill(name);
    await dialog.getByLabel("Saldo inicial (R$)").fill(initial);
    await dialog.getByRole("button", { name: "Criar conta" }).click();
    await expect(dialog).toBeHidden();
  }

  await page.goto("/lancamentos/novo");
  await page.getByText("Transferência", { exact: true }).click();
  await page.getByLabel("Valor (R$)").fill("125");
  await page.getByLabel("Descrição").fill(description);
  await page.getByLabel("Conta de origem").click();
  await page.getByRole("option", { name: sourceName, exact: true }).click();
  // Espera o popup da origem fechar: a mesma conta também aparece na lista de destino.
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.getByLabel("Conta de destino").click();
  await page.getByRole("option", { name: destinationName, exact: true }).click();
  await page.getByLabel("Data").fill(`${month}-15`);
  await page.getByRole("button", { name: "Criar lançamento" }).click();
  const row = page.getByRole("listitem").filter({ hasText: description });
  await expect(row).toContainText(`${sourceName} → ${destinationName}`);
  await page.goto("/contas");
  await expect(page.getByRole("listitem").filter({ hasText: sourceName })).toContainText(
    "R$ 375,00",
  );
  await expect(page.getByRole("listitem").filter({ hasText: destinationName })).toContainText(
    "R$ 145,00",
  );

  await page.goto(`/lancamentos?mes=${month}`);
  await row.getByRole("button", { name: `Ações para ${description}` }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  const edit = page.getByRole("dialog", { name: "Editar transferência" });
  await edit.getByLabel("Valor (R$)").fill("150");
  await edit.getByRole("button", { name: "Salvar alterações" }).click();
  // Transferência aparece sem sinal: não é gasto nem receita.
  await expect(row).toContainText("R$ 150,00");
  await expect(row).not.toContainText("-R$");
  await page.goto("/contas");
  await expect(page.getByRole("listitem").filter({ hasText: sourceName })).toContainText(
    "R$ 350,00",
  );
  await expect(page.getByRole("listitem").filter({ hasText: destinationName })).toContainText(
    "R$ 170,00",
  );

  await page.goto(`/lancamentos?mes=${month}`);
  await row.getByRole("button", { name: `Ações para ${description}` }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  const removal = page.getByRole("dialog", { name: "Excluir transferência" });
  await removal.getByRole("button", { name: "Excluir transferência" }).click();
  // Só navega depois de a action terminar (o diálogo fecha ao concluir).
  await expect(removal).toBeHidden();
  await expect(page.getByText("Transferência excluída.")).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.goto("/contas");
  await expect(page.getByRole("listitem").filter({ hasText: sourceName })).toContainText(
    "R$ 500,00",
  );
  await expect(page.getByRole("listitem").filter({ hasText: destinationName })).toContainText(
    "R$ 20,00",
  );
});
