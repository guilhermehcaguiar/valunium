# 08: Ajustar saldo de conta investimento

**What to build:** Na conta investimento, o usuário informa o saldo atual; o sistema gera um lançamento de ajuste com a diferença. O saldo continua derivado.

**Blocked by:** 09 (Transferência entre contas)

**Status:** done

- [ ] Novos tipos de lançamento `adjustment_in`/`adjustment_out`, que afetam o saldo mas não contam como receita nem despesa (domínio + testes)
- [ ] Termo "Ajuste de saldo" adicionado ao GLOSSARY
- [ ] Ação "Ajustar saldo" disponível só para contas investimento; diferença zero não gera lançamento
- [ ] Ajuste aparece na lista de lançamentos sem categoria
- [ ] E2E do fluxo
