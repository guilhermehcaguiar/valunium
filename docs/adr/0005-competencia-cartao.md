# ADR-0005 — Regime de competência para cartão de crédito

- Status: aceito · Data: 2026-12-02

## Contexto
Gastos no cartão podem ser contados pela data da compra (competência) ou pelo vencimento da fatura (caixa). Isso afeta dashboard e orçamentos.

## Decisão
**Competência**: compra à vista conta no mês da data da compra; cada parcela de compra parcelada conta no seu mês de referência (mês da compra + n−1). O saldo das contas de movimentação só muda no **pagamento da fatura** (transferência).

## Consequências
- Orçamento reflete quando o usuário decidiu gastar, e parcelados não estouram um único mês.
- Pagamento de fatura não é despesa (evita contagem dupla).
- Cada parcela carrega `referenceMonth` e `statementId` separadamente — o mês de competência e a fatura podem diferir.
