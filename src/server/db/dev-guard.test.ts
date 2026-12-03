import { describe, expect, it } from "vitest";
import { assertDevelopmentDatabaseUrl } from "./dev-guard";

describe("assertDevelopmentDatabaseUrl", () => {
  it("exige URL efetiva", () => {
    expect(() => assertDevelopmentDatabaseUrl(undefined, "postgres://prod/db")).toThrow(/ausente/);
  });

  it("recusa o mesmo endpoint mesmo com credenciais diferentes", () => {
    expect(() =>
      assertDevelopmentDatabaseUrl(
        "postgres://dev:secret@ep-prod.neon.tech/app?sslmode=require",
        "postgres://prod:secret@ep-prod.neon.tech/app",
      ),
    ).toThrow(/produção/);
  });

  it("recusa mesmo host ainda que o caminho do banco seja diferente", () => {
    expect(() =>
      assertDevelopmentDatabaseUrl(
        "postgres://dev@ep-prod.neon.tech/dev",
        "postgres://prod@ep-prod.neon.tech/prod",
      ),
    ).toThrow(/produção/);
  });

  it("recusa o mesmo endpoint com e sem pool", () => {
    expect(() =>
      assertDevelopmentDatabaseUrl(
        "postgres://u@ep-prod-123.sa-east-1.aws.neon.tech/app",
        "postgres://u@ep-prod-123-pooler.sa-east-1.aws.neon.tech/app",
      ),
    ).toThrow(/produção/);
  });

  it("falha fechado sem a URL de produção para comparar", () => {
    expect(() =>
      assertDevelopmentDatabaseUrl("postgres://dev@ep-dev.neon.tech/app", undefined),
    ).toThrow(/produção ausente/);
  });

  it("permite endpoints diferentes", () => {
    expect(() =>
      assertDevelopmentDatabaseUrl(
        "postgres://dev@ep-dev.neon.tech/app",
        "postgres://prod@ep-prod.neon.tech/app",
      ),
    ).not.toThrow();
  });
});
