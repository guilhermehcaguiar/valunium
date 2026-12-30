import { expect, test } from "@playwright/test";
import path from "node:path";

test("revisa e confirma OFX e identifica reimportação", async ({ page }, testInfo) => {
  const name = `E2E importação ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel("Saldo inicial (R$)").fill("0");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();
  await page.goto("/importar");
  const upload = async () => {
    await page.getByLabel("Conta", { exact: true }).click();
    await page.getByRole("option", { name, exact: true }).click();
    await page
      .getByLabel("Arquivo OFX ou CSV (até 1 MB)")
      .setInputFiles(path.join(process.cwd(), "e2e/fixtures/importacao.ofx"));
    await page.getByRole("button", { name: "Revisar arquivo" }).click();
    await expect(
      page.getByRole("checkbox", { name: "Incluir E2E compra importada" }),
    ).toBeVisible();
  };
  await upload();
  await page.getByRole("button", { name: "Importar 1 lançamento" }).click();
  await expect(page.getByText("Lançamentos importados.")).toBeVisible();
  await upload();
  await expect(page.getByText("Duplicado")).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Incluir E2E compra importada" }),
  ).not.toBeChecked();
});

test("importa CSV no cartão e atribui a compra à fatura", async ({ page }, testInfo) => {
  const name = `E2E cartão importação ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/contas");
  await page.getByRole("button", { name: "Nova conta" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nova conta" });
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel("Tipo").click();
  await page.getByRole("option", { name: "Cartão de crédito" }).click();
  await dialog.getByLabel("Limite (R$)").fill("1000");
  await dialog.getByLabel("Dia de fechamento").fill("10");
  await dialog.getByLabel("Dia de vencimento").fill("17");
  await dialog.getByRole("button", { name: "Criar conta" }).click();
  await expect(dialog).toBeHidden();
  await page.goto("/importar");
  await page.getByLabel("Conta", { exact: true }).click();
  await page.getByRole("option", { name, exact: true }).click();
  await page
    .getByLabel("Arquivo OFX ou CSV (até 1 MB)")
    .setInputFiles(path.join(process.cwd(), "e2e/fixtures/fatura.csv"));
  await page.getByLabel("Layout de CSV de fatura").click();
  await page.getByRole("option", { name: "Novo layout" }).click();
  await page.getByLabel("Nome do layout").fill(name);
  await page.getByLabel("Coluna de data").fill("date");
  await page.getByLabel("Coluna de descrição").fill("title");
  await page.getByLabel("Coluna de valor").fill("amount");
  await page.getByRole("button", { name: "Revisar arquivo" }).click();
  await expect(page.getByText("E2E compra CSV", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Importar 1 lançamento" }).click();
  await expect(page.getByText("Lançamentos importados.")).toBeVisible();
  await page.getByLabel("Layout de CSV de fatura").click();
  await expect(page.getByRole("option", { name, exact: true })).toBeVisible();
  await page.goto("/contas");
  await page
    .getByRole("listitem")
    .filter({ hasText: name })
    .getByRole("button", { name: `Ações para ${name}` })
    .click();
  await page.getByRole("menuitem", { name: "Ver faturas" }).click();
  await page.waitForURL(/\/faturas/);
  const url = new URL(page.url());
  url.searchParams.set("mes", "2045-03");
  await page.goto(url.toString());
  await expect(page.getByText("E2E compra CSV", { exact: true })).toBeVisible();
});
