import { clerk, clerkSetup } from "@clerk/testing/playwright";
import { neon } from "@neondatabase/serverless";
import { expect, test as setup } from "@playwright/test";

setup.describe.configure({ mode: "serial" });

setup("configura o Clerk para testes", async () => {
  await clerkSetup({ publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY });
});

setup("limpa dados de execuções anteriores", async () => {
  // Só roda contra o branch "dev" do Neon (.env.development.local); dados E2E têm prefixo fixo.
  const sql = neon(process.env.DATABASE_URL!);
  await sql`delete from transactions where account_id in (select id from accounts where name like 'Conta E2E %')`;
  await sql`delete from accounts where name like 'Conta E2E %'`;
  await sql`delete from categories where parent_id in (select id from categories where name like 'E2E %')`;
  await sql`delete from categories where name like 'E2E %'`;
});

setup("autentica o usuário de teste", async ({ page }) => {
  const emailAddress = process.env.E2E_CLERK_USER_USERNAME;
  if (!emailAddress) throw new Error("Defina E2E_CLERK_USER_USERNAME");

  await page.goto("/entrar");
  // Login por ticket (gerado pela Backend API): evita a verificação de novo dispositivo.
  await clerk.signIn({ page, emailAddress });
  await page.goto("/painel");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Olá");
  await page.context().storageState({ path: "playwright/.auth/user.json" });
});
