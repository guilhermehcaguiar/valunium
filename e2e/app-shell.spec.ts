import { expect, test } from "@playwright/test";

test("mostra a navegação principal e marca a tela atual", async ({ page, isMobile }) => {
  await page.goto("/painel");
  const nav = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true });
  await expect(nav.getByRole("link", { name: "Visão geral" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  for (const name of ["Lançamentos", "Faturas"])
    await expect(nav.getByRole("link", { name })).toBeVisible();
  if (isMobile) {
    await expect(nav.getByRole("link", { name: "Novo lançamento" })).toBeVisible();
    await nav.getByRole("button", { name: "Mais" }).click();
    const dialog = page.getByRole("dialog", { name: "Mais" });
    for (const name of ["Recorrências", "Contas", "Categorias", "Orçamentos", "Metas"]) {
      await expect(dialog.getByRole("link", { name })).toBeVisible();
    }
    await dialog.getByRole("link", { name: "Contas" }).click();
    await expect(nav.getByRole("button", { name: "Mais" })).toHaveAttribute("aria-current", "page");
    await expect(dialog).toBeHidden();
  } else {
    for (const name of ["Recorrências", "Contas", "Categorias", "Orçamentos", "Metas"]) {
      await expect(nav.getByRole("link", { name })).toBeVisible();
    }
  }
  await page.screenshot({ path: `test-results/shell-${isMobile ? "mobile" : "desktop"}.png` });
});
