# ADR-0007 — Recorrências materializadas como lançamentos previstos

- Status: aceito · Data: 2026-12-02

## Contexto
Recorrências podem ser calculadas sob demanda ou gravadas como lançamentos futuros. O usuário quer confirmar cada ocorrência e editar séries com escopo (só este / este e os próximos / todos).

## Decisão
A regra de recorrência **materializa** lançamentos com status `scheduled` até um horizonte (12 meses), estendido por job agendado. Confirmar muda para `posted`. Cada lançamento guarda `seriesId` e `seriesIndex`; edição com escopo opera sobre esses campos. Parcelas de cartão usam o mesmo mecanismo de série.

## Consequências
- Consultas e projeções são simples (tudo é lançamento).
- Alterar a regra exige regenerar previstos futuros não confirmados — lógica de domínio testada.
- Itens efetivados e parcelas em fatura fechada ficam protegidos salvo confirmação explícita.
