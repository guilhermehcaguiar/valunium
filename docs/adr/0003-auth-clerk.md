# ADR-0003 — Autenticação com Clerk

- Status: aceito · Data: 2026-12-02

## Contexto

Produto multi-usuário que precisa de cadastro, verificação de e-mail, recuperação de senha e sessões seguras, sem gastar tempo construindo auth.

## Decisão

**Clerk**, apenas **e-mail + senha** no MVP. O app guarda o `clerkUserId` como `user_id` nas tabelas. Webhook do Clerk (`user.created` / `user.deleted`) cria o conjunto padrão de categorias e apaga os dados do usuário.

> Atualização: a criação das categorias padrão passou a ser feita no primeiro acesso, sem `user.created`; ver [ADR-0010](0010-categorias-padrao-no-primeiro-acesso.md). O `user.deleted` continua valendo.

## Consequências

- Custo por usuário ativo acima do plano gratuito — aceitável no MVP; reavaliar (Better Auth) se crescer.
- Adicionar Google/magic link depois é configuração, não código.
- Exclusão de conta (LGPD) precisa apagar dados no Postgres **e** o usuário no Clerk.
