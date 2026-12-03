import { expect, test } from "@playwright/test";

test("lista as categorias padrão em dois níveis", async ({ page }) => {
  await page.goto("/categorias");
  const moradia = page.getByRole("listitem").filter({ hasText: /^Moradia/ }).first();
  await expect(moradia).toBeVisible();
  await expect(page.getByRole("list", { name: "Subcategorias de Moradia" })).toContainText("Aluguel");
  await page.getByRole("tab", { name: "Receitas" }).click();
  await expect(page.getByText("Salário", { exact: true })).toBeVisible();
});

test("cria, renomeia e arquiva categoria e subcategoria", async ({ page }, testInfo) => {
  const name = `E2E ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/categorias");
  await page.getByRole("tab", { name: "Receitas" }).click();
  const panel = page.getByRole("tabpanel");

  await panel.getByRole("button", { name: "Nova categoria" }).click();
  await page.getByRole("dialog").getByLabel("Nome").fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  const card = panel.getByRole("listitem").filter({ hasText: name }).first();
  await expect(card).toBeVisible();

  await card.getByRole("button", { name: `Ações para ${name}` }).click();
  await page.getByRole("menuitem", { name: "Nova subcategoria" }).click();
  await expect(page.getByRole("dialog")).toContainText(`Nova subcategoria em ${name}`);
  await page.getByRole("dialog").getByLabel("Nome").fill("Bônus");
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  await expect(panel.getByRole("list", { name: `Subcategorias de ${name}` })).toContainText("Bônus");

  await card.getByRole("button", { name: `Ações para ${name}` }).click();
  await page.getByRole("menuitem", { name: "Renomear" }).click();
  await page.getByRole("dialog").getByLabel("Nome").fill(`${name} renomeada`);
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  const renamed = panel.getByRole("listitem").filter({ hasText: `${name} renomeada` }).first();
  await expect(renamed).toBeVisible();

  await renamed.getByRole("button", { name: `Ações para ${name} renomeada` }).click();
  await page.getByRole("menuitem", { name: "Arquivar" }).click();
  await expect(panel.getByText(`${name} renomeada`)).toHaveCount(0);
});
