# ADR-0001 — Monolito full-stack em Next.js

- Status: aceito · Data: 2026-12-02

## Contexto
Produto web multi-usuário, desenvolvido por uma pessoa com auxílio de IA, com entrega incremental e deploy contínuo.

## Decisão
Um único app **Next.js (App Router)** em TypeScript: UI com React Server Components, mutações via Server Actions, Route Handlers apenas onde necessário (webhooks, importação, futuro bot do Telegram). UI com **Tailwind CSS + shadcn/ui**. Deploy na **Vercel**.

O domínio financeiro (faturas, parcelas, competência, recorrência, OFX) vive em módulos TypeScript puros (`src/domain/`), sem dependência de Next.js ou banco, para serem testáveis em isolamento.

## Consequências
- Um repositório, um deploy, tipos compartilhados ponta a ponta.
- Bot do Telegram (Fase 2) entra como webhook no mesmo app.
- Jobs agendados (fechamento de fatura, materialização de recorrências, cotações) usam Vercel Schedules.
- Alternativas descartadas: SPA + API separada (NestJS/Fastify) e backend Python — mais infraestrutura sem ganho para o escopo.
