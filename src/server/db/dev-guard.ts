import { config } from "dotenv";

/** Compara endpoints, ignorando protocolo, credenciais, porta e parâmetros. */
export function assertDevelopmentDatabaseUrl(
  effectiveUrl: string | undefined,
  productionUrl: string | undefined,
): void {
  if (!effectiveUrl?.trim()) {
    throw new Error(
      "DATABASE_URL efetiva ausente; configure .env.development.local para o banco dev.",
    );
  }
  if (!productionUrl?.trim()) {
    throw new Error(
      "DATABASE_URL de produção ausente em .env.local; sem ela não dá para confirmar que o banco é dev.",
    );
  }

  let effective: URL;
  let production: URL;
  try {
    effective = new URL(effectiveUrl);
    production = new URL(productionUrl);
  } catch {
    throw new Error("DATABASE_URL inválida; não foi possível confirmar que o banco é dev.");
  }
  // O Neon expõe o mesmo endpoint com e sem pool ("ep-x-pooler..." e "ep-x...").
  const endpoint = (url: URL) =>
    `${url.hostname.toLowerCase().replace("-pooler.", ".")}${url.port ? `:${url.port}` : ""}`;
  if (endpoint(effective) === endpoint(production)) {
    throw new Error(
      "Recusando escrita: DATABASE_URL efetiva aponta para o mesmo endpoint do banco de produção.",
    );
  }
}

/** Lê explicitamente dev como efetiva e .env.local somente como referência de produção. */
export function assertDevelopmentDatabaseFromEnvFiles(): string {
  const effective = config({ path: ".env.development.local", override: true, quiet: true }).parsed
    ?.DATABASE_URL;
  const production = config({ path: ".env.local", override: true, quiet: true }).parsed
    ?.DATABASE_URL;
  assertDevelopmentDatabaseUrl(effective, production);
  return effective!;
}
