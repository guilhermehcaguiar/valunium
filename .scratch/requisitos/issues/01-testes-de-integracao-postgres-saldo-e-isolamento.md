# 01: Testes de integração Postgres: saldo e isolamento

**What to build:** Base de testes de integração contra o Postgres do branch dev, separada da suíte de domínio. Prova que o saldo calculado no banco é igual ao do domínio (`computeBalance`) e que um usuário não lê nem altera dados de outro.

**Blocked by:** None (can start immediately)

**Status:** done

- [ ] Suíte de integração separada (config e script próprios, ex.: `pnpm test:int`), que não roda no `pnpm test`
- [ ] Usa usuários sintéticos com IDs únicos por execução e apaga só os dados desses usuários no fim
- [ ] Recusa rodar se o banco não for o branch dev (checagem explícita antes de qualquer escrita)
- [ ] Teste: saldo de contas listado pelo servidor == `computeBalance` para um conjunto de lançamentos (receita, despesa, transferência, previsto)
- [ ] Teste: funções de dados de contas, categorias e lançamentos não retornam nem alteram registros de outro usuário
