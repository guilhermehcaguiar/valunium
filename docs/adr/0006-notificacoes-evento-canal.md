# ADR-0006 — Notificações como eventos entregues por canais

- Status: aceito · Data: 2026-12-02

## Contexto
MVP só notifica dentro do sistema (badge + card em destaque). Fase 2 adiciona Telegram; outros canais podem vir depois.

## Decisão
Regras de domínio emitem **eventos** (`budget.threshold_reached`, `statement.due_soon`, `scheduled.overdue`...). Um despachante grava o evento e o entrega a cada **canal** habilitado pelo usuário. Canal `in_app` no MVP; `telegram` na Fase 2. Eventos têm chave de idempotência (ex.: orçamento X, mês Y, limiar 80%) para não notificar duas vezes.

## Consequências
- Adicionar um canal não toca regras de domínio.
- Preferências de canal por tipo de evento ficam por usuário.
