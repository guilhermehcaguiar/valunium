import { expect, test } from "@playwright/test";

test("edita este e os próximos e exclui todos de uma recorrência", async ({ page }, testInfo) => {
  const account = `Conta E2E série ${testInfo.project.name} ${Date.now()}`;
  const description = `Série E2E ${testInfo.project.name} ${Date.now()}`;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
  }).format(new Date());
  const [year, month] = today.split("-").map(Number);
  const offset = testInfo.project.name === "mobile" ? 7 : 6;
  const monthAt = (n: number) =>
    new Date(Date.UTC(year, month - 1 + offset + n, 1)).toISOString().slice(0, 7);
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const accountDialog = page.getByRole("dialog", { name: "Nova conta" });
  await accountDialog.getByLabel("Nome").fill(account);
  await accountDialog.getByLabel("Saldo inicial (R$)").fill("0");
  await accountDialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(accountDialog).toBeHidden();
  await expect(page.getByText("Conta criada.").last()).toBeVisible();
  await page.goto("/recorrencias");
  await page.getByLabel("Descrição").fill(description);
  await page.getByLabel("Valor (R$)").fill("30,00");
  await page.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name: account, exact: true }).click();
  await page.getByLabel("Categoria").click();
  await page.getByRole("option", { name: "Alimentação › Mercado", exact: true }).click();
  await page.getByLabel("Início").fill(`${monthAt(0)}-15`);
  await page.getByRole("button", { name: "Criar recorrência" }).click();
  await expect(page.getByText("Recorrência criada.")).toBeVisible();
  await page.goto(`/lancamentos?mes=${monthAt(1)}`);
  await page.getByRole("button", { name: `Ações para ${description}` }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  const edit = page.getByRole("dialog", { name: "Editar recorrência" });
  await edit.getByLabel("Valor (R$)").fill("45,00");
  await edit.getByLabel("Este e os próximos").check();
  await edit.getByRole("button", { name: "Salvar" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText("Série atualizada.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: description })).toContainText("45,00");
  await page.goto(`/lancamentos?mes=${monthAt(0)}`);
  await expect(page.getByRole("listitem").filter({ hasText: description })).toContainText("30,00");
  await page.goto(`/lancamentos?mes=${monthAt(2)}`);
  await expect(page.getByRole("listitem").filter({ hasText: description })).toContainText("45,00");
  await page.getByRole("button", { name: `Ações para ${description}` }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  const remove = page.getByRole("dialog", { name: "Excluir recorrência" });
  await remove.getByLabel("Todos").check();
  await remove.getByRole("button", { name: "Excluir" }).click();
  await expect(remove).toBeHidden();
  await expect(page.getByText("Série excluída.")).toBeVisible();
  for (const n of [0, 1, 2]) {
    await page.goto(`/lancamentos?mes=${monthAt(n)}`);
    await expect(page.getByRole("listitem").filter({ hasText: description })).toHaveCount(0);
  }
});
