import { expect, test } from "@playwright/test";

test("mostra a navegação principal e marca a tela atual", async ({ page, isMobile }) => {
  await page.goto("/painel");
  const nav = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: isMobile ? "Visão" : "Visão geral" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.screenshot({ path: `test-results/shell-${isMobile ? "mobile" : "desktop"}.png` });
});
