# 02: Pertencimento garantido no banco

**What to build:** O banco recusa um lançamento cuja conta ou categoria seja de outro usuário, mesmo se a aplicação falhar em validar.

**Blocked by:** 01 (Testes de integração Postgres: saldo e isolamento)

**Status:** done

- [ ] Restrição no banco (ex.: FK composta com `user_id`) ligando lançamento→conta e lançamento→categoria do mesmo usuário
- [ ] Subcategoria e categoria pai do mesmo usuário
- [ ] Teste de integração prova a recusa
