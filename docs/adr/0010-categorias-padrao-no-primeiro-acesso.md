# ADR-0010 — Categorias padrão no primeiro acesso, sem webhook

- Status: aceito · Data: 2026-12-03 · Substitui parcialmente: ADR-0003 (webhook `user.created`)

## Contexto

O ADR-0003 previa o webhook `user.created` do Clerk para criar o conjunto padrão de categorias. Na Etapa 1, o onboarding foi implementado no primeiro acesso ao app: o layout autenticado garante as categorias padrão de forma idempotente, com advisory lock por usuário. Isso funciona também em desenvolvimento local, onde o Clerk não alcança a máquina por webhook.

## Decisão

As categorias padrão são criadas **no primeiro acesso autenticado ao app**, de forma idempotente e segura contra concorrência. Não usamos webhook `user.created`.

O webhook `user.deleted` continua necessário (ADR-0003): ele apaga os dados do usuário quando a conta é excluída fora do app (pelo componente do Clerk ou pelo painel). Será implementado com verificação de assinatura no ticket de exclusão de conta (Etapa 7).

## Consequências

- Nenhuma dependência de entrega de webhook para um usuário novo conseguir usar o app; também não há corrida entre o webhook e o primeiro acesso.
- O primeiro carregamento do app faz uma checagem extra (barata e idempotente) por requisição do layout.
- Até o webhook `user.deleted` existir, excluir a conta pelo Clerk deixa dados órfãos no Postgres.
