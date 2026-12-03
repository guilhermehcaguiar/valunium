# ADR-0008 — TDD no domínio + E2E leve

- Status: aceito · Data: 2026-12-02

## Decisão
- Regras financeiras em `src/domain/` desenvolvidas com **TDD em Vitest**: atribuição de fatura, parcelamento, competência, saldos, recorrência e edição de séries, deduplicação e parsing OFX/CSV, orçamento e metas.
- Testes de integração da camada de dados contra Postgres real (branch Neon ou container) para as consultas críticas e o isolamento por usuário.
- **Playwright** para poucos fluxos críticos: cadastro/login, lançar despesa, compra parcelada no cartão, importar OFX.

## Consequências
- O domínio é puro (sem I/O), o que mantém os testes rápidos.
- Não buscamos cobertura de UI ampla no MVP.
