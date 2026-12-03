# ADR-0011 — Horizonte de recorrências estendido no acesso, sem job agendado

- Status: aceito · Data: 2026-12-03 · Ajusta: ADR-0007 (extensão por job agendado)

## Contexto

O ADR-0007 materializa as recorrências como lançamentos previstos até um horizonte de 12 meses, "estendido por job agendado". Um job exige rota HTTP protegida por segredo, configuração de agendamento na Vercel e não roda no desenvolvimento local. O horizonte só precisa avançar para quem usa o app.

## Decisão

A extensão do horizonte é **idempotente e preguiçosa**: no layout autenticado, junto do onboarding, se alguma regra do usuário tem `materialized_until` a menos de 11 meses de hoje, os previstos são materializados até hoje + 12 meses. Quando não há nada a fazer, custa uma consulta.

## Consequências

- Sem rota pública nem segredo de cron: menos superfície de ataque e nada para configurar.
- Funciona igual em dev, preview e produção.
- Um usuário que não abre o app por mais de um ano tem os previstos estendidos no próximo acesso. Alertas fora do app (ex.: Telegram na Fase 2) vão precisar de um job; aí o mesmo serviço idempotente é chamado por um Vercel Schedule.
