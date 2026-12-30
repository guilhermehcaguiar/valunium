import { clerk, clerkSetup } from "@clerk/testing/playwright";
import { neon } from "@neondatabase/serverless";
import { expect, test as setup } from "@playwright/test";
import { assertDevelopmentDatabaseFromEnvFiles } from "../src/server/db/dev-guard";

setup.describe.configure({ mode: "serial" });

setup("configura o Clerk para testes", async () => {
  await clerkSetup({ publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY });
});

setup("autentica o usuário de teste e limpa execuções anteriores", async ({ page }) => {
  const emailAddress = process.env.E2E_CLERK_USER_USERNAME;
  if (!emailAddress) throw new Error("Defina E2E_CLERK_USER_USERNAME");

  await page.goto("/entrar");
  await clerk.signIn({ page, emailAddress });
  await page.goto("/painel");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Olá");

  // Só apaga no branch dev do Neon, e só dados com "E2E" no nome do usuário de teste.
  const databaseUrl = assertDevelopmentDatabaseFromEnvFiles();
  // Espera o Clerk carregar no cliente antes de ler o usuário (senão vem nulo às vezes).
  await clerk.loaded({ page });
  const userId = await page.evaluate(
    () => (window as unknown as { Clerk?: { user?: { id: string } | null } }).Clerk?.user?.id,
  );
  if (!userId)
    throw new Error("Não foi possível identificar o usuário Clerk autenticado para limpeza E2E.");
  const sql = neon(databaseUrl);
  await sql`delete from notifications where user_id = ${userId} and title like '%E2E%'`;
  await sql`delete from notification_events where user_id = ${userId} and (event_key like 'budget:%' and split_part(event_key, ':', 2) in (select id::text from categories where user_id = ${userId} and name like 'E2E %') or event_key like 'scheduled:%' and split_part(event_key, ':', 2) in (select id::text from transactions where user_id = ${userId} and description like '%E2E%'))`;
  await sql`delete from goal_movements where user_id = ${userId} and goal_id in (select id from goals where user_id = ${userId} and name like 'E2E %')`;
  await sql`delete from goals where user_id = ${userId} and name like 'E2E %'`;
  await sql`delete from budgets where user_id = ${userId} and category_id in (select id from categories where user_id = ${userId} and name like 'E2E %')`;
  await sql`delete from csv_layouts where user_id = ${userId} and name like 'E2E %'`;
  await sql`delete from import_batches where user_id = ${userId} and account_id in (select id from accounts where user_id = ${userId} and name like '%E2E%')`;
  await sql`delete from categorization_rules where user_id = ${userId} and category_id in (select id from categories where user_id = ${userId} and name like 'E2E %')`;
  await sql`delete from transactions where user_id = ${userId} and (description like '%E2E%' or account_id in (select id from accounts where user_id = ${userId} and name like '%E2E%'))`;
  // Recorrências e faturas apontam para contas/categorias: saem antes delas.
  await sql`delete from recurrences where user_id = ${userId} and (description like '%E2E%' or account_id in (select id from accounts where user_id = ${userId} and name like '%E2E%') or category_id in (select id from categories where user_id = ${userId} and name like 'E2E %'))`;
  await sql`delete from statements where user_id = ${userId} and account_id in (select id from accounts where user_id = ${userId} and name like '%E2E%')`;
  await sql`delete from accounts where user_id = ${userId} and name like '%E2E%'`;
  await sql`delete from categories where user_id = ${userId} and parent_id in (select id from categories where user_id = ${userId} and name like 'E2E %')`;
  await sql`delete from categories where user_id = ${userId} and name like 'E2E %'`;
  await page.context().storageState({ path: "playwright/.auth/user.json" });
});
