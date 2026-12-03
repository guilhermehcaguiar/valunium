# ADR-0002 — PostgreSQL (Neon) com Drizzle ORM

- Status: aceito · Data: 2026-12-02

## Contexto
Dados relacionais com forte integridade (contas, lançamentos, faturas, parcelas) e consultas agregadas por mês/categoria.

## Decisão
**PostgreSQL** gerenciado pela **Neon** (provisionado via Vercel Marketplace), acessado com **Drizzle ORM** e migrações versionadas (`drizzle-kit`).

## Consequências
- Branches de banco da Neon por preview deployment.
- Constraints e chaves estrangeiras no banco reforçam invariantes (ex.: lançamento pertence a conta do mesmo usuário).
- Toda tabela de dados do usuário tem `user_id` e índice começando por ele; o acesso passa por uma camada que injeta o usuário autenticado.
