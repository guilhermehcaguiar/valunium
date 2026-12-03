# ADR-0004 — Dinheiro como inteiro em centavos + código de moeda

- Status: aceito · Data: 2026-12-02

## Contexto
Ponto flutuante gera erros de arredondamento inaceitáveis em finanças. O MVP é só BRL, mas a Fase 3 (investimentos no exterior) exige multi-moeda.

## Decisão
Todo valor monetário é armazenado como **inteiro em centavos** (`bigint`) acompanhado de **código de moeda ISO 4217** (`char(3)`, default `BRL`). No domínio, um tipo `Money { amount: bigint | number inteiro, currency }` com operações seguras. Divisão (parcelas) distribui o resto de centavos na primeira parcela. Formatação só na borda (UI), com `Intl.NumberFormat('pt-BR')`.

## Consequências
- Somar moedas diferentes é erro de domínio; conversão exigirá cotação explícita (Fase 3).
- Quantidades de ativos (Fase 3) usam `numeric` de alta precisão, separado de `Money`.
