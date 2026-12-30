import { expect, test } from "@playwright/test";

test("abre a central pelo sino", async ({ page }) => {
  await page.goto("/painel");
  await page
    .getByRole("link", { name: /Notificações, .* não lidas/ })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL(/\/notificacoes/);
  await expect(page.getByRole("heading", { name: "Notificações", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Marcar todas como lidas" })).toBeVisible();
});
