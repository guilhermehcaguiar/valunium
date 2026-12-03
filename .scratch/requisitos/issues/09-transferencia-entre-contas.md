# 09: Transferência entre contas

**What to build:** Criar, editar e excluir transferências entre duas contas do usuário. Gera o par `transfer_out`/`transfer_in` ligado por `transferGroupId`, de forma atômica, sem categoria, fora de receitas e despesas.

**Blocked by:** None (can start immediately)

**Status:** done

- [ ] Regra de domínio: origem ≠ destino, mesma moeda, valor positivo (testes Vitest)
- [ ] Criação, edição e exclusão do par em uma transação de banco; contas validadas para o usuário
- [ ] Formulário de novo lançamento ganha o tipo Transferência (conta de origem e de destino, sem categoria)
- [ ] Lista mostra a transferência e o saldo das duas contas reflete o movimento
- [ ] E2E: criar, editar e excluir transferência conferindo os saldos
