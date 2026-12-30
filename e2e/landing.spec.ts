import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("mostra a landing page para visitantes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Controle financeiro para a vida como ela é.",
  );
  const signUpLinks = page.getByRole("link", { name: "Criar conta grátis" });
  await expect(signUpLinks).toHaveCount(3);
  for (const link of await signUpLinks.all())
    await expect(link).toHaveAttribute("href", "/cadastro");
  const signInLinks = page.getByRole("link", { name: "Entrar", exact: true });
  await expect(signInLinks).toHaveCount(2);
  for (const link of await signInLinks.all()) await expect(link).toHaveAttribute("href", "/entrar");
});
