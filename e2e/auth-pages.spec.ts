import { expect, test } from "@playwright/test";

// Sem sessão: as telas de login e cadastro precisam renderizar o formulário sem loop de redirect.
test.use({ storageState: { cookies: [], origins: [] } });

test("visitante é levado ao login e vê o formulário", async ({ page }) => {
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/entrar/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(page.getByText("para continuar em Valunium")).toBeVisible();
  await expect(page.getByLabel("Seu e-mail")).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(page.getByLabel("Seu e-mail")).toBeVisible();
});

test("cadastro mostra o formulário", async ({ page }) => {
  await page.goto("/cadastro");
  await expect(page.getByRole("heading", { name: "Criar sua conta" })).toBeVisible();
  await expect(page.getByText("para continuar em Valunium")).toBeVisible();
  // Nome e sobrenome são obrigatórios no cadastro (configurado no Clerk).
  await expect(page.getByLabel("Nome", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Sobrenome", { exact: true })).toBeVisible();
});
