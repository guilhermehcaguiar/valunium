import { expect, test } from "@playwright/test";

test("exibe perfil, exporta dados e exige confirmação para excluir", async ({ page }) => {
  await page.goto("/conta");
  await expect(page.getByRole("heading", { name: "Perfil" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Exportar meus dados" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Zona de perigo: excluir conta" })).toBeVisible();
  const json = page.waitForEvent("download");
  await page.getByRole("link", { name: "Baixar JSON" }).click();
  expect((await json).suggestedFilename()).toMatch(/^valunium-dados-\d{4}-\d{2}-\d{2}\.json$/);
  const csv = page.waitForEvent("download");
  await page.getByRole("link", { name: "Baixar CSV de Contas" }).click();
  expect((await csv).suggestedFilename()).toMatch(/^valunium-contas-\d{4}-\d{2}-\d{2}\.csv$/);
  await page.getByRole("button", { name: "Excluir conta" }).click();
  const dialog = page.getByRole("dialog", { name: "Excluir conta" });
  const submit = dialog.getByRole("button", { name: "Excluir minha conta" });
  await expect(submit).toBeDisabled();
  await dialog.getByLabel("Digite EXCLUIR para confirmar").fill("EXCLUIR");
  await expect(submit).toBeEnabled();
});
