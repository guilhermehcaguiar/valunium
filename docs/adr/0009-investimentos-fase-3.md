# ADR-0009 — Investimentos: carteira por ativo com cotações automáticas (Fase 3)

- Status: aceito (implementação na Fase 3) · Data: 2026-12-02

## Contexto
O usuário quer acompanhar investimentos por ativo em renda variável B3, renda fixa, cripto e exterior/fundos.

## Decisão
- No MVP, a conta `investment` tem apenas saldo manual.
- Na Fase 3, módulo de **carteira**: ativos, operações (compra/venda), preço médio, posição, rentabilidade e proventos.
- **Cotações automáticas diárias** via job agendado: brapi.dev (B3), BCB/SGS (CDI, IPCA, câmbio), provedor de cripto e de mercado americano (a escolher). Renda fixa calculada pelo indexador.
- Multi-moeda ativada nesta fase, apoiada no ADR-0004; patrimônio consolidado em BRL.
- Apuração de IR/DARF fica fora; reavaliar depois.

## Consequências
- Dependência de APIs externas: precisa de cache de cotações, tolerância a falha e indicação de "cotação de DD/MM".
- A escolha exata dos provedores será um novo ADR no início da Fase 3.
